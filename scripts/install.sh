#!/usr/bin/env bash
set -euo pipefail
cd /workspace
if ! pg_isready -q; then
  sudo pg_ctlcluster 16 main start || true
fi
npm ci
npx prisma generate
npx prisma db push
npx tsx prisma/seed.ts
npm run build
