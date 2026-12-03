# Arbeitsregeln (Lignatherm Werk-Tycoon)
- Quelle: `lignatherm-idle/src/*`; `python3 build.py` erzeugt `index.html`. Nie `index.html` von Hand ändern.
- Alle Module teilen einen globalen Scope → keine doppelten `const/let`-Namen.
- Typ-IDs und Spielstand-Felder nie umbenennen/umnummerieren; neue Dinge anhängen, Migration in `save.js` (`migrateSave`) ergänzen, `sanitizeState()` für Defaults.
- Ehrlichkeit: keine Behauptungen zu iPhone-FPS oder nicht ausgeführten Tests. Kein Gratisgeld zum Ausbalancieren.
- Vor jedem Commit: `sh tests/run_logic.sh`, `NODE_PATH=$(npm root -g) node tests/smoke.js`, `node tests/fuzz.js`.
- Kleine Commits; Branch `claude/upbeat-gates-hnkvz7`; keine PRs ohne Auftrag. Veröffentlichung: Artifact `449fea5a-2e02-4763-8b4e-3d268f0bfb68` (aktuelle Version vorher per get_artifact holen).
- Dokumentation: nur `PROJEKT.md` (Status), `NEXT_STEPS.md`.

## Command Center / Wiederaufnahme
Siehe `dev/RESUME.md` (Aufgaben, Bugs, Ereignisse, Dashboard). `index.html` nie von Hand ändern; `models/test_*.glb` sind git-ignoriert.
