#!/usr/bin/env bash
# Installation Variante A (lokal, ohne Docker) – Linux & macOS.
#   bash scripts/install.sh            # Installation + Prüfung + Daten
#   bash scripts/install.sh --tests    # zusätzlich komplette Testsuite
set -euo pipefail
cd "$(dirname "$0")/.."
PY="${PYTHON:-python3}"
command -v "$PY" >/dev/null || { echo "Python 3.12+ fehlt (https://www.python.org/downloads/)"; exit 1; }
"$PY" -c 'import sys; sys.exit(0 if sys.version_info >= (3,12) else 1)' || { echo "Python >= 3.12 erforderlich"; exit 1; }
[ -d .venv ] || "$PY" -m venv .venv
. .venv/bin/activate
python -m pip install --quiet --upgrade pip
python -m pip install --quiet -r requirements.txt
[ "${1:-}" = "--tests" ] && python -m pip install --quiet -r requirements-dev.txt
[ -f .env ] || { cp .env.example .env; chmod 600 .env; }
python -m ats.cli init-db
python -m ats.cli data download || echo "WARNUNG: Datendownload fehlgeschlagen – später erneut: python -m ats.cli data download"
python -m ats.cli validate > data/validation.log 2>&1 && echo "Strategie-Validierung: reports/validation_*.md" || echo "WARNUNG: Validierung fehlgeschlagen – siehe data/validation.log"
if [ -t 0 ]; then python -m ats.cli setup; fi
python -m ats.cli doctor
[ "${1:-}" = "--tests" ] && python -m pytest
echo
echo "Fertig. Starten:  bash scripts/start.sh    Stoppen: bash scripts/stop.sh"
