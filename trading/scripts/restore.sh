#!/usr/bin/env bash
# Wiederherstellung: bash scripts/restore.sh data/backups/ats_YYYYMMDD_HHMMSS.sqlite  (Dienst vorher stoppen)
set -euo pipefail
cd "$(dirname "$0")/.."; [ -d .venv ] && . .venv/bin/activate
[ $# -eq 1 ] || { echo "Aufruf: $0 <backup.sqlite>"; ls -1t data/backups/ 2>/dev/null | head; exit 1; }
python -m ats.cli restore "$1"
