#!/bin/bash
# Alle Tests der Werk-Simulation (Browser-Tests mit Software-Rendering: Logik und relative Werte, keine iPhone-Bildraten)
set -e; cd "$(dirname "$0")"; export NODE_PATH=${NODE_PATH:-$(npm root -g)}
node build.js; node tests/sim.test.js; node tests/hmi.test.js; QUICK=${QUICK:-1} node tests/world.test.js --models; node tests/game.test.js; [ -n "$SOAK" ] && node tests/soak.test.js; echo ALLES GRÜN
