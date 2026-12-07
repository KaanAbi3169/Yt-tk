# Bekannte Fehler und Grenzen (ehrlich)

- **Schwarze Welt (Screenshots 26/28):** nicht reproduzierbar. Abgemildert durch sofortiges Neuzeichnen nach Resize/Qualitätswechsel und Wiederherstellung bei WebGL-Context-Loss. Ursache nicht sicher belegt.
- **iPhone-Leistung:** nicht gemessen. Alle Tests laufen mit Software-Rendering in Chromium (Playwright). Keine FPS-Aussage für echte Geräte.
- **Export „Datei speichern“:** im Artifact-Viewer ohne Wirkung (Downloads gesperrt); Text-Export zum Kopieren funktioniert.
- **Abhol-LKW:** als 3D-Fahrzeuge auf der Oststraße und südlich vor dem Zaun sichtbar (nicht in der Verladehalle). Der Hackschnitzel-Verkäuferhandel ist davon getrennt.
- **Grafik:** siehe GRAFIK.md (neue Umgebung, Menü, UI; offene Punkte dort aufgelistet). Keine GLB-Modelle, Bäume/Felder noch stilisiert.
- **Nicht gebaut:** Materialfluss-Simulation, Absauganlage als Anlagentyp, Rohr-Analyse, Sozialgebäude als 3D-Bauten, getrennte Branchenwelten, Sound-Kanäle, Anlagen-Schaltbild, visuelle Regressionstests. Labor ist ein 3D-Gebäude (westlich vom Büro), kein begehbarer Innenraum.
- **Prozessfenster** ist eine vereinfachte Regelstrecke, keine physikalische Simulation.
- Bei langen Hintergrundpausen (>1,5 s) laufen Bauzeiten per Echtzeituhr weiter, Auftragsuhren werden verschoben.
