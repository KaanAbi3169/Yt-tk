#!/usr/bin/env bash
# Sicherung der Datenbank inkl. automatischem Wiederherstellungstest. Ziel: data/backups/
set -euo pipefail
cd "$(dirname "$0")/.."; [ -d .venv ] && . .venv/bin/activate
python -m ats.cli backup
ls -1t data/backups/ats_*.sqlite 2>/dev/null | tail -n +31 | xargs -r rm --   # die 30 neuesten behalten
