#!/usr/bin/env bash
set -euo pipefail
cd /workspace
export PORT="${PORT:-3000}"
if [[ ! -d .next ]]; then
  npm run build
fi
exec npm start
