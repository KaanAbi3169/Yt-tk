# Nächste Schritte (empfohlene Reihenfolge)
1. (Erledigt) Lager/Abholung, 3D-Abhol-LKW, freie Lagerware, Vertrieb zusammen mit dem Hackschnitzelhandel (§17–18). Dieselben Verkäufer und derselbe Auto-Verkauf: kürzere Abholung und früherer Lager-LKW, der Lagererlös bleibt der einbehaltene Wert.
2. (Kern erledigt) Chargenqualität, Labor als 3D-Gebäude westlich vom Büro, Reklamationen an der Charge (Auftrag und freie Lagerware). Offen in §19: nichts weiter am Kern.
3. (Erledigt) Live-Verläufe, Forschungsbaum, Anlagen-Schaltbild in der Leitwarte, Analysekarten auf der 3D-Karte (Schalter „Analyse auf der Karte“). Offen in §25–27: nichts weiter am Kern.
4. (Teilweise) Grundflächen: Energie 1×2, Verpackung und Lager 2×1, gelbe Fläche auf dem Boden, Vorschau am nächsten Bauplatz. Offen: weitere Grundrisse (2×2), Deko/Zäune als eigene Bauteile, durchgängiges UI-Designsystem (§6–10). Netto-HUD und Sheet-Größen sind schon da.
5. Grafikprototyp (Hackschnitzelannahme, Energiezentrale, Refiner) mit Vorher/Nachher-Screenshots (§3–5).
6. Materialfluss-Simulation + Absauganlage (neue stabile Typ-ID anhängen) (§11–14).
7. Meilensteine/Awards, Balance-Simulationen mit festen Seeds (§35, §38).
8. Niedrige Priorität: echte getrennte Branchenwelten, Sound-Kanäle.
9. Asset-Stand (siehe ASSET_LICENSES.md): Profi-Modelle im Spiel: Arbeiter (Quaternius + UAL), LKW, Radlader, Gabelstapler, Lagerecke, Pförtnerhaus, Trafohäuser; selbst modelliert: Wasserturm, Bürogebäude (`scripts/build_*.py`). Offen: Anlagen bleiben prozedural (bewusst, Ausbaustufen/Animationen), Arbeiter-Kleidung (Standardpaket hat keine Arbeitskleidung), iPhone-Messung (FPS, Ladezeit, 9,8 MB index.html) – nur auf dem Gerät möglich, Qualitätsstufen für schwächere Geräte prüfen.
Nach jedem Schritt: `tests/run_logic.sh`, `tests/smoke.js`, `tests/fuzz.js`, danach committen, pushen, veröffentlichen.

## Stand 4.12.2026 (Prüfung)
- Qualitätsstufen (niedrig–ultra) und adaptive Anpassung (Frame-Zeit-Fenster) existieren bereits in `world3.js` (`W3.setQuality`); Vegetation/Büsche skalieren mit.
- LKW-Abladen im Spiel (Headless, 3 Frames) geprüft: Auflieger fest am Zug, gerade Ausrichtung, kein Kippen. Keine Messung auf dem iPhone.
- Arbeiter (Prüfung 4.12.): `worker.glb` hat bereits Warnweste mit Reflexstreifen, Schutzhelm, Handschuhe, Stiefel; Rollen unterscheiden sich per Farbe (z. B. orange Overall bei Mechanikern). Im Spielzoom wirken sie stimmig; weiter verbesserbar wären Detailmodelle (Overall-Schnitt, Werkzeuge) nur mit eigenem Modellieraufwand.
