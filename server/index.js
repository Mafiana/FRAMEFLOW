import express from "express";
import multer from "multer";
import OpenAI from "openai";
import "dotenv/config";
import ffmpegPath from "ffmpeg-static";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

const app = express();
app.use(express.json({ limit: "2mb" }));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 300 * 1024 * 1024 } });
const port = process.env.TRANSCRIBE_PORT || 8787;
const ffmpegExecutable = ffmpegPath || process.env.FFMPEG_PATH || "ffmpeg";

// Curated free Microsoft Edge neural voices (Clipchamp-class)
const EDGE_VOICES = [
  { id: "en-US-AriaNeural", name: "Aria", locale: "en-US", gender: "Female", style: "News, Novel" },
  { id: "en-US-JennyNeural", name: "Jenny", locale: "en-US", gender: "Female", style: "General" },
  { id: "en-US-GuyNeural", name: "Guy", locale: "en-US", gender: "Male", style: "News, Novel" },
  { id: "en-US-SaraNeural", name: "Sara", locale: "en-US", gender: "Female", style: "General" },
  { id: "en-US-AvaNeural", name: "Ava", locale: "en-US", gender: "Female", style: "Conversation" },
  { id: "en-US-AndrewNeural", name: "Andrew", locale: "en-US", gender: "Male", style: "Conversation" },
  { id: "en-US-EmmaNeural", name: "Emma", locale: "en-US", gender: "Female", style: "Conversation" },
  { id: "en-US-BrianNeural", name: "Brian", locale: "en-US", gender: "Male", style: "Conversation" },
  { id: "en-US-ChristopherNeural", name: "Christopher", locale: "en-US", gender: "Male", style: "News" },
  { id: "en-US-MichelleNeural", name: "Michelle", locale: "en-US", gender: "Female", style: "News" },
  { id: "en-US-EricNeural", name: "Eric", locale: "en-US", gender: "Male", style: "News" },
  { id: "en-US-SteffanNeural", name: "Steffan", locale: "en-US", gender: "Male", style: "News" },
  { id: "en-US-RogerNeural", name: "Roger", locale: "en-US", gender: "Male", style: "News" },
  { id: "en-US-AnaNeural", name: "Ana", locale: "en-US", gender: "Female", style: "Cartoon" },
  { id: "en-GB-SoniaNeural", name: "Sonia (UK)", locale: "en-GB", gender: "Female", style: "General" },
  { id: "en-GB-RyanNeural", name: "Ryan (UK)", locale: "en-GB", gender: "Male", style: "General" },
  { id: "en-GB-LibbyNeural", name: "Libby (UK)", locale: "en-GB", gender: "Female", style: "General" },
  { id: "en-GB-ThomasNeural", name: "Thomas (UK)", locale: "en-GB", gender: "Male", style: "General" },
];

function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { ...opts });
    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (c) => { stdout += c.toString(); });
    child.stderr?.on("data", (c) => { stderr += c.toString(); });
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve({ stdout, stderr }) : reject(new Error(stderr || `${cmd} exited ${code}`))));
  });
}

function parseVttWords(vtt, fullText) {
  // edge-tts VTT is cue-based; approximate word times from cues or fallback to even split
  const cues = [];
  const re = /(\d{2}:\d{2}:\d{2}\.\d{3}) --> (\d{2}:\d{2}:\d{2}\.\d{3})\s*\n([\s\S]*?)(?=\n\n|\n\d+\n|$)/g;
  const toSec = (ts) => {
    const [h, m, rest] = ts.split(":");
    const [s, ms] = rest.split(".");
    return (+h) * 3600 + (+m) * 60 + (+s) + (+ms) / 1000;
  };
  let m;
  while ((m = re.exec(vtt))) {
    cues.push({ start: toSec(m[1]), end: toSec(m[2]), text: m[3].replace(/\n/g, " ").trim() });
  }
  const words = fullText.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  if (!cues.length) {
    const total = Math.max(1, words.length * 0.35);
    let t = 0;
    const step = total / words.length;
    return words.map((word) => {
      const start = t;
      t += step;
      return { word, start, end: t };
    });
  }
  // Map words across cue timeline
  const totalDur = cues[cues.length - 1].end;
  const allCueText = cues.map((c) => c.text).join(" ");
  const cueWords = allCueText.split(/\s+/).filter(Boolean);
  if (cueWords.length === words.length) {
    const out = [];
    let wi = 0;
    for (const cue of cues) {
      const parts = cue.text.split(/\s+/).filter(Boolean);
      const span = Math.max(0.05, cue.end - cue.start);
      parts.forEach((w, i) => {
        const start = cue.start + (i / parts.length) * span;
        const end = cue.start + ((i + 1) / parts.length) * span;
        out.push({ word: words[wi] || w, start, end });
        wi++;
      });
    }
    return out;
  }
  // Proportional fallback using total VTT duration
  let t = 0;
  const step = totalDur / words.length;
  return words.map((word) => {
    const start = t;
    t += step;
    return { word, start, end: t };
  });
}

app.get("/api/health", (_req, res) =>
  res.json({ ok: true, mp4: Boolean(ffmpegExecutable), tts: true, voices: EDGE_VOICES.length })
);

app.get("/api/tts/voices", (_req, res) => {
  res.json({ voices: EDGE_VOICES });
});

app.post("/api/tts", async (req, res) => {
  let directory;
  try {
    const text = String(req.body?.text || "").trim();
    if (!text) return res.status(400).json({ error: "Provide text to speak." });
    if (text.length > 5000) return res.status(400).json({ error: "Text is too long (max 5000 characters)." });

    const voice = String(req.body?.voice || "en-US-AriaNeural");
    const allowed = EDGE_VOICES.some((v) => v.id === voice);
    const voiceId = allowed ? voice : "en-US-AriaNeural";

    // rate: 0.7–1.3 → edge-tts uses ±N%
    let ratePct = Math.round(((Number(req.body?.rate) || 1) - 1) * 100);
    ratePct = Math.max(-30, Math.min(30, ratePct));
    const rate = `${ratePct >= 0 ? "+" : ""}${ratePct}%`;

    directory = await mkdtemp(join(tmpdir(), "frameflow-tts-"));
    const mp3Path = join(directory, "speech.mp3");
    const vttPath = join(directory, "speech.vtt");

    await run("edge-tts", [
      "--voice", voiceId,
      "--rate", rate,
      "--text", text,
      "--write-media", mp3Path,
      "--write-subtitles", vttPath,
    ]);

    const [mp3, vtt] = await Promise.all([
      readFile(mp3Path),
      readFile(vttPath, "utf8").catch(() => ""),
    ]);
    const words = parseVttWords(vtt, text);

    res.json({
      voice: voiceId,
      audioBase64: mp3.toString("base64"),
      mimeType: "audio/mpeg",
      words,
      duration: words.length ? words[words.length - 1].end : null,
    });
  } catch (error) {
    console.error(error);
    if (!res.headersSent) {
      res.status(500).json({
        error:
          error?.message?.includes("edge-tts") || error?.message?.includes("ENOENT")
            ? "AI voice service unavailable. Install edge-tts on the server (pip install edge-tts)."
            : error?.message || "TTS failed.",
      });
    }
  } finally {
    if (directory) await rm(directory, { recursive: true, force: true }).catch(() => {});
  }
});

app.post("/api/transcribe", upload.single("file"), async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) return res.status(503).json({ error: "Set OPENAI_API_KEY in the server .env file first." });
    if (!req.file) return res.status(400).json({ error: "Upload an audio file." });
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const file = new File([req.file.buffer], req.file.originalname || "voiceover-audio", { type: req.file.mimetype });
    const result = await client.audio.transcriptions.create({
      file,
      model: "whisper-1",
      response_format: "verbose_json",
      timestamp_granularities: ["word"],
    });
    const words = (result.words || []).map((item) => ({ word: item.word, start: item.start, end: item.end }));
    if (!words.length) return res.status(422).json({ error: "No word timestamps returned. Try a clearer audio file." });
    res.json({ text: result.text, words });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error?.message || "Transcription failed." });
  }
});

app.post("/api/convert", upload.single("file"), async (req, res) => {
  let directory;
  try {
    if (!req.file) return res.status(400).json({ error: "Upload a WebM video to convert." });
    if (!req.file.mimetype.includes("webm") && !req.file.originalname?.endsWith(".webm")) {
      return res.status(415).json({ error: "The converter expects a WebM recording." });
    }
    directory = await mkdtemp(join(tmpdir(), "frameflow-"));
    const input = join(directory, `${randomUUID()}.webm`);
    const output = join(directory, `${randomUUID()}.mp4`);
    await writeFile(input, req.file.buffer);
    await new Promise((resolve, reject) => {
      const child = spawn(ffmpegExecutable, [
        "-y", "-i", input, "-map", "0:v:0", "-map", "0:a?",
        "-c:v", "libx264", "-preset", "medium", "-crf", "20",
        "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k",
        "-movflags", "+faststart", output,
      ]);
      let stderr = "";
      child.stderr.on("data", (chunk) => {
        stderr = (stderr + chunk.toString()).slice(-5000);
      });
      child.on("error", reject);
      child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`FFmpeg exited with code ${code}: ${stderr}`))));
    });
    const mp4 = await readFile(output);
    res.set({
      "Content-Type": "video/mp4",
      "Content-Length": String(mp4.length),
      "Content-Disposition": 'attachment; filename="frameflow-video.mp4"',
    });
    res.send(mp4);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) res.status(500).json({ error: error?.message || "MP4 conversion failed." });
  } finally {
    if (directory) await rm(directory, { recursive: true, force: true }).catch(() => {});
  }
});

app.listen(port, () => console.log(`FrameFlow API listening on http://localhost:${port}`));
