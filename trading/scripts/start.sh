#!/usr/bin/env bash
# Startet Engine (Paper Trading) und Dashboard im Hintergrund. Logs: data/logs/ (rotierend).
set -euo pipefail
cd "$(dirname "$0")/.."
[ -d .venv ] && . .venv/bin/activate
mkdir -p data/logs
if [ -f data/ats.pid ] && kill -0 "$(cat data/ats.pid)" 2>/dev/null; then echo "Engine läuft bereits (PID $(cat data/ats.pid))"; else
  nohup python -m ats.cli run --log-file data/logs/engine.log > data/logs/engine.stdout 2>&1 &
  echo "Engine gestartet (PID $!)"; fi
if [ -f data/dashboard.pid ] && kill -0 "$(cat data/dashboard.pid)" 2>/dev/null; then echo "Dashboard läuft bereits"; else
  nohup python -m ats.cli dashboard --host 127.0.0.1 --port "${ATS_PORT:-8080}" > data/logs/dashboard.log 2>&1 &
  echo $! > data/dashboard.pid; echo "Dashboard: http://127.0.0.1:${ATS_PORT:-8080}"; fi
sleep 3
python -m ats.cli health || { echo "Health-Check fehlgeschlagen – siehe data/logs/"; exit 1; }
