# Wiederaufnahme (zuerst lesen)
- Stand/Aufgaben: `dev/tasks.json`, Bugs `dev/bugs.json`, Ereignisse `dev/events.jsonl`, Werkzeuge `dev/tools.json` (`node dev/probe.js`).
- Eintragen: `node dev/log.js event|task|bug …` (Syntax im Kopf von `dev/log.js`). Dashboard: `node dev/build_dashboard.js --img` → `dev/command-center.html`; live: `node dev/server.js` (127.0.0.1:8787).
- Spiel: `python3 build.py`; Tests: `sh tests/run_logic.sh`, `NODE_PATH=$(npm root -g) node tests/smoke.js`, `node tests/fuzz.js`.
- Asset-Pipeline: `tools/procure.py` (Poly Haven), Sketchfab-API (Token im Environment, Proxy injiziert), `tools/optimize.sh` (gltf-transform in /tmp/gt; `npm i @gltf-transform/cli sharp force-graph`), bpy 5.3 per `uv venv /tmp/bpyenv && uv pip install --python /tmp/bpyenv/bin/python bpy`.
- Testscene: `WITH_TEST=1 python3 build.py` bettet `models/test_*.glb` ein (sonst ausgelassen); Quellen in `ASSET_LICENSES.md`; `src/testscene.js` → `W3.assetTest(0,-90)`.
- Offen/nächste Schritte: siehe `tasks.json` (status todo/opt/blocked). Wichtigste: Profi-Figur ins Spiel (npc.js), Industrieanlagen-Modelle (Refiner, Trockner, Presse – bpy), Gebäude-Austausch, Playwright-Platzierungstests, Grafikstufen.
- Ehrlichkeit: keine iPhone-Messung; keine Subagenten genutzt; Blender-GUI/MCP-Add-on nicht vorhanden (nur bpy headless).
