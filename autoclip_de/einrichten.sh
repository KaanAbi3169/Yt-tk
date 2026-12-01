#!/usr/bin/env bash
# Richtet AutoClip (deutsch) in einer Claude-Cloud-Sitzung ein. Ohne eigenen KI-Schlüssel:
# AutoClip lädt + transkribiert + rendert, Claude wählt die Highlights und schreibt die Texte.
# Aufruf: bash autoclip_de/einrichten.sh [zielordner]   (Standard: ~/autoclip)
set -euo pipefail
HIER="$(cd "$(dirname "$0")" && pwd)"
ZIEL="${1:-$HOME/autoclip}"
[ -d "$ZIEL/.git" ] || git clone -q --depth 1 https://github.com/zhouxiaoka/autoclip "$ZIEL"
python3 "$HIER/deutsch_machen.py" "$ZIEL"
fc-list | grep -qi "Noto Sans CJK" || { apt-get update -q >/dev/null; apt-get install -y -q fonts-noto-cjk >/dev/null; }
command -v ffmpeg >/dev/null || apt-get install -y -q ffmpeg >/dev/null
[ -x "$ZIEL/.venv/bin/python" ] || python3 -m venv "$ZIEL/.venv"
"$ZIEL/.venv/bin/pip" install -q -r "$ZIEL/requirements.txt"
echo "Fertig. Benutzen:"
echo "  cd $ZIEL && export AUTOCLIP_DATA_DIR=$ZIEL/daten"
echo "  .venv/bin/python -m backend.cli ingest <video-oder-link>      # liefert project_id + Untertitel"
echo "  .venv/bin/python -m backend.cli render <project_id> --plan plan.json --no-kits"
