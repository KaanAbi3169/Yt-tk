#!/usr/bin/env bash
# Local installation (virtualenv). Usage: bash scripts/install.sh
set -euo pipefail
cd "$(dirname "$0")/.."
python3 -m venv .venv
. .venv/bin/activate
pip install --upgrade pip
pip install -r requirements-dev.txt
[ -f .env ] || cp .env.example .env
python -m pytest
python -m ats.cli validate
echo "OK. Next: edit .env, then 'bash scripts/start.sh'"
