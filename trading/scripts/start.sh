#!/usr/bin/env bash
# Start engine + dashboard locally (paper mode). For 24/7 use docker compose up -d.
set -euo pipefail
cd "$(dirname "$0")/.."
. .venv/bin/activate 2>/dev/null || true
set -a; [ -f .env ] && . ./.env; set +a
python -m ats.cli status
python -m ats.cli run &
ENGINE=$!
trap 'kill $ENGINE' EXIT
python -m ats.cli dashboard --host 127.0.0.1 --port 8080
