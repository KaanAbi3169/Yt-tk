#!/usr/bin/env bash
# Stoppt Engine und Dashboard sicher (SIGTERM -> Zyklus wird sauber beendet, Heartbeat STOPPED).
set -uo pipefail
cd "$(dirname "$0")/.."
stop() { local f=$1 name=$2
  [ -f "$f" ] || { echo "$name: nicht aktiv"; return; }
  local pid; pid=$(cat "$f")
  if kill -0 "$pid" 2>/dev/null; then kill -TERM "$pid"
    for _ in $(seq 1 30); do kill -0 "$pid" 2>/dev/null || break; sleep 1; done
    kill -0 "$pid" 2>/dev/null && { echo "$name reagiert nicht – erzwinge"; kill -KILL "$pid"; }
  fi
  rm -f "$f"; echo "$name gestoppt"; }
stop data/ats.pid Engine
stop data/dashboard.pid Dashboard
