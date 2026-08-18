#!/usr/bin/env bash
set -euo pipefail
cd /workspace
npm ci
npx prisma generate
if [[ -n "${DATABASE_URL:-}" ]]; then
  npx prisma migrate deploy || true
fi
