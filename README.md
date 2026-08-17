# Lumen

A local **video generation studio**. Describe a scene, pick a style, and Lumen renders an original MP4 — including full **20-minute** films — with motion, typography, and a generated score.

## Features

- Prompt-to-video films: 15s preview, 5 min, 10 min, or **20 min**
- Styles: cinematic, neon, nature, sunset, ocean, aurora, noir
- Aspect ratios: 16:9, 9:16, 1:1
- In-app player, download, and generation library
- Runs entirely on this machine with FFmpeg (no cloud video API)

Long films render a seamless motion bed, then loop it to the requested length so a 20-minute clip finishes in tens of seconds rather than hours.

## Development

```bash
./scripts/install.sh
npm test
npm start
```

Open http://localhost:3000

## Cloud Agent

- **Install:** `./scripts/install.sh`
- **Start:** `./scripts/start.sh`

Requires `ffmpeg` and `ffprobe` on `PATH`.
