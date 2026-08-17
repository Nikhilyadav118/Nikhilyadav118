# Lumen

A local **video generation studio**. Describe a scene, pick a style, and Lumen renders an original MP4 with motion, typography, and a generated score.

## Features

- Prompt-to-video clips (3s, 5s, or 8s)
- Styles: cinematic, neon, nature, sunset, ocean, aurora, noir
- Aspect ratios: 16:9, 9:16, 1:1
- In-app player and generation library
- Runs entirely on this machine with FFmpeg (no cloud video API)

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

Requires `ffmpeg` on `PATH`.
