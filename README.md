# MYME

**MYME = Make Your Movie Engine**

An AI filmmaking studio: idea → story → screenplay → characters → scenes → shots → keyframes → video → voice → music → timeline → render.

## Stack

- Next.js (App Router) + TypeScript + Tailwind
- PostgreSQL + Prisma
- Auth.js (email credentials + optional Google)
- Provider interfaces for text, image, video, voice, music, lip-sync, storage, and render
- Local FFmpeg pipeline so the studio runs without vendor keys

## Setup

```bash
cp .env.example .env
./scripts/install.sh
npm test
./scripts/start.sh
```

Open http://localhost:3000

Demo director: `demo@myme.studio` / `myme-demo-2026`

## Architecture

AI vendors are selected with environment variables (`AI_TEXT_PROVIDER`, `AI_VIDEO_PROVIDER`, …). Mock/FFmpeg implementations ship by default and can be replaced without redesigning the app.
