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
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 300 * 1024 * 1024 } });
const port = process.env.TRANSCRIBE_PORT || 8787;
const ffmpegExecutable = ffmpegPath || process.env.FFMPEG_PATH || "ffmpeg";

app.get("/api/health", (_req, res) => res.json({ ok: true, mp4: Boolean(ffmpegExecutable) }));

app.post("/api/transcribe", upload.single("file"), async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) return res.status(503).json({ error: "Set OPENAI_API_KEY in the server .env file first." });
    if (!req.file) return res.status(400).json({ error: "Upload an audio file." });
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const file = new File([req.file.buffer], req.file.originalname || "voiceover-audio", { type: req.file.mimetype });
    const result = await client.audio.transcriptions.create({
      file, model: "whisper-1", response_format: "verbose_json", timestamp_granularities: ["word"]
    });
    const words = (result.words || []).map(item => ({ word: item.word, start: item.start, end: item.end }));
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
        "-movflags", "+faststart", output
      ]);
      let stderr = "";
      child.stderr.on("data", chunk => { stderr = (stderr + chunk.toString()).slice(-5000); });
      child.on("error", reject);
      child.on("close", code => code === 0 ? resolve() : reject(new Error(`FFmpeg exited with code ${code}: ${stderr}`)));
    });
    const mp4 = await readFile(output);
    res.set({ "Content-Type": "video/mp4", "Content-Length": String(mp4.length), "Content-Disposition": 'attachment; filename="frameflow-video.mp4"' });
    res.send(mp4);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) res.status(500).json({ error: error?.message || "MP4 conversion failed." });
  } finally {
    if (directory) await rm(directory, { recursive: true, force: true }).catch(() => {});
  }
});

app.listen(port, () => console.log(`FrameFlow API listening on http://localhost:${port}`));
