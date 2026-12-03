# Bekannte Fehler und Grenzen (ehrlich)

- **Schwarze Welt (Screenshots 26/28):** nicht reproduzierbar. Abgemildert durch sofortiges Neuzeichnen nach Resize/Qualitätswechsel und Wiederherstellung bei WebGL-Context-Loss. Ursache nicht sicher belegt.
- **iPhone-Leistung:** nicht gemessen. Alle Tests laufen mit Software-Rendering in Chromium (Playwright). Keine FPS-Aussage für echte Geräte.
- **Export „Datei speichern“:** im Artifact-Viewer ohne Wirkung (Downloads gesperrt); Text-Export zum Kopieren funktioniert.
- **Abhol-LKW:** nur als Termin/Countdown, keine 3D-Fahrzeuge. Freie Lagerware außerhalb von Aufträgen fehlt.
- **Grafik:** Modernisierung ist dezent (Shader, Farben, einzelne Anbauten); keine neuen Modelle, keine echten Normal-Map-Dateien, kein Straßen-Redesign, keine begehbaren Innenräume.
- **Nicht gebaut:** Materialfluss-Simulation, Absauganlage als Anlagentyp, Rohr-Analyse, Mitarbeiter-Urlaub/Sozialgebäude, Labor als 3D-Gebäude, getrennte Branchenwelten, Sound-Kanäle, Meilensteine/Awards, Anlagen-Schaltbild, visuelle Regressionstests.
- **Prozessfenster** ist eine vereinfachte Regelstrecke, keine physikalische Simulation.
- Bei langen Hintergrundpausen (>1,5 s) laufen Bauzeiten per Echtzeituhr weiter, Auftragsuhren werden verschoben.
