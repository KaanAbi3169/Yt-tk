# Lignatherm Werk-Simulation

Aufbau- und Simulationsspiel: ein Holzfaser-Dämmplattenwerk (Trockenverfahren) selbst bauen, verbinden, besetzen und aus der Leitwarte betreiben. Eine einzige offline-fähige `index.html` (Three.js r128), gedacht für iPhone/Safari.

## Spielprinzip
Brennstoff-Annahme → Energieanlage (Dampf) · Hackschnitzel-Annahme → Refiner → Trockner → Beleimung → Formstation/Vorpresse → Hauptpresse → Säge → Profilierung → Verpackung → Lager → Kunden. Labor prüft Chargen, Gewebefilter halten den Staubgrenzwert (je 5 laufende staubende Anlagen ein Filter), Sozialgebäude hebt die Stimmung. Ohne besetzte **Leitwarte** startet keine Hauptanlage. Sollwerte (Restfeuchte, Leimanteil, Presstemperatur, Pressdruck …) beeinflussen die Qualität; Kundenaufträge verlangen Mindestqualität.
Bedienung: 1 Finger = Karte verschieben, 2 Finger = drehen/neigen/zoomen. Unten: Ansehen, Bauen, Verbinden, Abriss, Leitwarte, Menü. Zwölf geführte Ziele erklären den Einstieg.

## Aufbau
- `src/sim.js` – reiner Logikkern (Geld in Cent, Stoffbilanz mit Hauptbuch, fester Schritt 0,1 s, Zufall im Spielstand, Prüfsumme). Spezifikation: `SPEC.md`.
- `src/world.js` – 3D-Welt, Bau-/Verbinden-/Abriss-Modus, Kamera, Fahrzeuge, Personal.
- `src/hmi.js` + `hmi.css` – Leitwarte (Fließbild, Alarme, Personal, Labor, Aufträge, Finanzen).
- `src/ui.js` – Spielkreislauf, Menüs, Ziele, Speichern. `src/sfx.js` – Klänge (WebAudio).
- `models/*.glb` – Blender-Modelle (`tools/blender/machines.py`, headless `pip install bpy==5.1.2`), `models/MANIFEST.json` mit Footprint und Anschlüssen; `src/sim.js` übernimmt diese Maße.
- `node build.js` → `index.html`.

## Tests
`./run_tests.sh` (Playwright, `NODE_PATH=$(npm root -g)`): Kern (Bilanz, Fuzz 120.000 Aktionen, Speichern/Laden, Filterpflicht) · Leitwarte · 3D-Welt (Draw-Calls, LKW nie rückwärts, Bauen/Verbinden/Abriss, Touch-Kamera) · Gesamtspiel im Hoch- und Querformat. `QUICK=0` für die lange Weltprüfung.
Browser-Tests laufen mit Software-Rendering: Logik und relative Werte, **keine** iPhone-Bildraten.

## Grenzen
Balancing nur per Simulation geprüft (volle Linie ≈ 115.000 € Gewinn je Spielstunde, Bau ≈ 2,5 Mio €). Modelle sind spielgerechte Vereinfachungen, keine Nachbauten der Werkspläne. Kein Tag/Nacht, kein iOS-App-Paket für diese Version.
