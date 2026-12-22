#!/bin/sh
# Alle Tests. Fuzz-Läufe über FUZZ=20000 ./run_tests.sh erhöhen.
set -e; cd "$(dirname "$0")"
node build.js
node tests/core.test.js "${FUZZ:-2000}"
export NODE_PATH="$(npm root -g)"
node tests/ui.js
node tests/vehicles.js
node tests/camera.js
node tests/plant.js
node tests/soak.js
