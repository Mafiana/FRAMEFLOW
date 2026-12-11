# FrameFlow Studio

A browser-based image-to-video editor built with React, TypeScript and Vite.

## Features

- Import multiple images and create portrait (9:16), landscape (16:9) or square videos.
- Preview crossfade, zoom, wipe and 3D-style flip transitions.
- Add cinematic slow zoom, gentle pan or static image movement.
- Apply natural, cinematic, warm, cool or black-and-white colour grades; cinematic mode adds a subtle vignette.
- Add voice-over or music, editable captions, browser dictation and optional word-level transcription.
- Add text or image watermarks and YouTube / Subscribe / Like / Follow call-to-action overlays.
- Export at 720p or 1080p and choose 30 or 60 FPS. The browser records a WebM stream, then converts it to H.264 MP4 through the optional server-side FFmpeg endpoint. If the conversion server is not running, the browser downloads the WebM fallback.

## Requirements

- Node.js 20 or newer recommended.
- A recent Chrome or Edge browser for canvas recording and audio capture.
- FFmpeg is bundled for supported server platforms by `ffmpeg-static`; deployment environments must allow the binary to execute. For platforms where the bundled binary is unavailable, install FFmpeg and adapt the server to its executable path.

## Run the editor

```bash
npm install
npm run dev
```

## Run the API (MP4 conversion and optional transcription)

In a second terminal:

```bash
cd server
npm install
cp .env.example .env
npm start
```

The API listens on `http://localhost:8787`; Vite proxies `/api` requests to it. `/api/health` reports whether the FFmpeg binary is available.

### Optional automatic transcription

Add your key to `server/.env`:

```env
OPENAI_API_KEY=your_api_key_here
TRANSCRIBE_PORT=8787
```

The transcription route uses OpenAI Whisper and returns word timestamps. API usage may incur charges. If no key is configured, the rest of the editor and MP4 conversion continue to work.

## Production build

```bash
npm run build
npm run preview
```

Deploy the Vite `dist` output as the frontend and deploy the `server` directory as a Node service. Configure the frontend host to proxy `/api/*` to the API service, or change the frontend API URL for your hosting setup. Keep the transcription key on the server; never put it in frontend code.

## Export notes

The browser records the composed canvas and optional audio as WebM. The server converts that recording to MP4 using H.264 video and AAC audio. Conversion requires the API service to be running and a compatible FFmpeg binary. Large projects require sufficient server memory and temporary disk space; the API currently accepts uploads up to 300 MB.

## V4 timeline editor

The V4 creator timeline adds per-image clip durations, duration-weighted clip blocks, clip selection, HTML drag-and-drop reordering, timeline scrubbing, and an audio-track lane when narration/music is loaded. The preview and export renderer now calculate each image's start/end time from its own duration, so timeline edits affect playback and export rather than only changing the display.

To edit a clip, select it in the timeline and adjust **Selected clip duration**. Drag a clip onto another clip to reorder the sequence. Use the playhead slider to preview a particular point in the edit. New images use the current **Seconds per image** setting as their initial duration.


## V5 — Multi-track audio timeline

This version extends the V4 image timeline with multiple independent audio clips. Use **Add audio tracks** to import several narration, music, or sound-effect files. Each clip includes:

- A decoded audio waveform preview.
- Timeline start position.
- Trim-in and trim-out controls.
- Independent volume control.
- A matching audio lane in the timeline.

During export, audio files are decoded and mixed with Web Audio. Each clip is scheduled at its timeline start, using its trim range and volume. MP4 conversion still requires the included optional FFmpeg server; if that service is unavailable, the browser downloads WebM instead.

### Audio format notes

The browser must be able to decode the selected audio format. MP3, WAV, and M4A are generally supported in current desktop browsers. Browser decoding support can vary by operating system and codec.

### Current limitations

- Audio track positions and trims are editable, but the preview player does not yet play/mix those tracks while scrubbing; the final export does mix them.
- There is no automatic beat detection or audio ducking yet.
- This remains a browser-based editor; keep the tab open during export.


## V6 — Per-clip keyframe animation

Each image clip now stores its own start and end transform keyframes. Select a clip in the timeline to edit its animation. Both endpoints support scale, horizontal position, vertical position, and rotation. The renderer interpolates between the values with smooth ease-in/ease-out motion, and the same drawing function is used by preview and video recording/export.

Quick presets include **Zoom in**, **Zoom out**, **Pan left**, **Pan right**, and **Tilt**. Use **Reset** to return the selected image to a neutral transform. Keyframe motion is independent for each image, so different clips can have different animation paths.

### V6 keyframe limitations

- Each image currently has a two-point transform animation (start and end), rather than an unlimited keyframe graph.
- Keyframes currently animate image transforms only; animated text, captions, and watermarks are not yet exposed as separate keyframe tracks.
- Rotation and large position offsets can reveal empty canvas edges; increase scale to maintain full-frame coverage.


## V7 — Animated text overlays
- Add a separate title/callout overlay independent of subtitles.
- Choose fade, slide-up, pop/scale, or typewriter entrance animation.
- Set overlay start time, duration, position, size, and colour.
- The title is rendered by the canvas draw pipeline, so it appears in preview and video export.


## V8 — Per-clip transition library
- Each image clip stores its own transition to the following image and transition duration.
- Included crossfade, wipe, zoom, flip, page-flip, spin, blur, glitch and light-leak looks.
- Cube-style turn is explicitly a 2D canvas simulation, not a true 3D scene.
- Transition choices and durations are rendered through the same canvas pipeline used for export.


## V9 — Save and reopen projects
- Save project settings, image files, audio files, watermark image, clip durations, transitions, keyframes, captions and overlays to browser IndexedDB.
- Reopen a saved project from the project list in the same browser/device.
- Rename projects, overwrite the current saved project, and delete saved entries.
- Project media stays in local browser storage; nothing is uploaded to a cloud service.
- Browser storage can be cleared by browser settings; export a final video as a separate backup.

## V10 — Cinematic storytelling

- **Anti-slideshow motion**: new images receive alternating cinematic keyframe paths (push, pull, pan, tilt, diagonal drift) so consecutive clips never move the same way.
- **Connecting transitions**: each clip is assigned a transition that leads into the next (crossfade, zoom, wipe, light-leak, blur, spin, page-flip, glitch, flip, cube) instead of a single global effect.
- **Story arrangement**: use **Arrange as a story** in Quick actions to retime clips (shorter open, longer mid/end), apply varied motion, and chain transitions for a complete narrative arc.
- **Narration-synced captions**: with Whisper word timestamps, captions use a karaoke-style window that highlights the active word in time with the voice-over.
- **Music + SFX + narration roles**: each audio track can be marked as Narration, Background music, or Sound effect. Filenames containing *voice*, *narrat*, *sfx*, etc. are auto-tagged. Music is automatically ducked under narration during preview and export.
- **Preview audio mix**: playhead playback now schedules multi-track audio (not only the final export).

## V11 — Favicon, save popup & free voices

- **Favicon**: SVG brand icon at `public/favicon.svg`, linked from `index.html`.
- **Save confirmation**: after a successful project save, a modal confirms the project name and offers **View projects** or **OK**.
- **Free voices**: uses the browser Web Speech API. On **Windows + Microsoft Edge**, free **Microsoft neural voices** (same family Clipchamp uses — Aria, Jenny, Guy, Sara, etc.) appear first in the list. Preview the script or generate a voice-over; word timings are applied for karaoke captions. Upload a recorded VO anytime for full control.

## V12 — Confirm delete, new video & AI Edge voices

- **Delete confirmation**: trash icons on images, audio tracks, and saved projects open a confirm popup before removing anything.
- **Create new video**: header and project bar button clears the current session (saved projects are kept).
- **AI Microsoft voices**: with the API server running and `edge-tts` installed (`pip install edge-tts`), **Generate voice-over** calls `/api/tts` for free neural voices (Aria, Jenny, Guy, Ava, Andrew, Emma, Brian, …). Audio is added as a **narration** track, word timestamps drive karaoke captions, and optional **Match video length to voice-over** retimes clips to the speech duration.
- **Browser voices** remain available as a fallback engine.
