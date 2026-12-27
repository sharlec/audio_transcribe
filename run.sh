#!/usr/bin/env bash
# Start the web UI. Usage: ./run.sh   (reads .env if present)
set -euo pipefail
cd "$(dirname "$0")"
if [ -f .env ]; then set -a; . ./.env; set +a; fi
exec .venv/bin/uvicorn app.main:app --host "${HOST:-0.0.0.0}" --port "${PORT:-8765}"
