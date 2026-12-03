# Grafik-Überarbeitung (Stand dieser Session)

Screenshots stammen aus dem laufenden Spiel (Chromium, Software-Rendering), `docs/grafik/`:
`vorher_gesamt/nah.png` (Stand vor der Überarbeitung), `nachher_gesamt/nah.png`, `menue_neu.png`, `nacht.png`, `regen.png`, `ausbaustufen.png`, `ui_eingeklappt.png`.

## Umgesetzt
- **Landschaft** (`src/env.js`): Gelände mit Splat-Shader (Gras, Erde, Fels, Schotter, Asphalt als PBR-Texturen mit Normal-Maps), Fluss als animiertes Band, Laub- und Nadelbäume mit unregelmäßigen, glatt schattierten Kronen (Instancing, Nah/Fern-LOD, Windbewegung), Sträucher, Wohnhäuser, Strommasten mit Leitungen, Berge im Hintergrund. Wald-/Feldverteilung über Dichtefunktionen statt Raster. Felder mit Pflanzreihen, Furchen und Flecken (Getreide, gepflügt, Raps, Wiese) statt grober Streifen.
- **Werkhof:** Asphalt mit Rinnen, Gullys, Ölflecken, Bordstein; unbebaute Plots als verdichteter Schotter; **Baugitter und Rahmen nur im Baumodus**. Paletten, Poller, Schilder, Rohrbrücke, Hecke, Pförtnerhaus/Schranke/Waage (schon vorhanden).
- **Rendering:** Standard-PBR-Material mit Rippen-Bump, Verwitterung, analytischer Himmelsspiegelung (IBL über PMREM funktionierte im Test-Renderer nicht und wurde verworfen). Farbkette bewusst display-referiert, kein Tone-Mapping. Nacht: Lichtpfützen unter Lampen, warm beleuchtete Fenster (eigenes Fenstermaterial mit Tag/Nacht-Tönung, je Scheibe unterschiedlich hell). Wetter: Regen/Schnee/Sturm dämpfen Sonne, Himmel und Nebel.
- **Hauptmenü:** echte 3D-Welt als Hintergrund mit langsamer Kamerafahrt, anthrazites Panel, neues Logo.
- **UI:** Design-System (Anthrazit, Blau als Akzent, flache Flächen), einklappbares Seitenmenü.
- **Ausbaustufen:** Hackschnitzel-Annahme (2→4 Silos, Entstaubung, Steuerhaus, Überdachung, Rotlichter/Wiegebrücke) und Energiezentrale (Economiser, Turbinenhalle, Elektrofilter, Rückkühler, zweiter Kamin) wachsen jetzt sichtbar mit der Stufe. Alle übrigen Anlagen bekommen stufenweise Anbauten (Rohrtrasse, Schaltschrank-Container, Tank, Abluftkamin, zweiter Container mit Warnmarkierung); die Grundmodelle selbst blieben unverändert.
- **Qualitätsstufen** Niedrig/Mittel/Hoch/Ultra: Auflösung, Schattenfrequenz und -größe, Baum-Schatten, Vegetationsmenge.

- **Arbeiter** (`docs/grafik/arbeiter.png`): neue Figur mit Beinen, Stiefeln, Gürtel mit Werkzeugtaschen, Warnweste mit Reflexstreifen, Langarm-Shirt, Handschuhen, Kopf und Schutzhelm mit Schirm. Arme sind eigene Instanzen und bewegen sich: Arbeit bei laufender Produktion, ruhige Haltung sonst; Mechaniker hämmern schneller. Die Beine laufen nicht (Figuren stehen an der Anlage). Maßstab 1,3×.

## Behobene Grafikfehler
- Titelbild wurde nie neu gezeichnet (eingefroren, bei neuem Spiel schwarz).
- Bodenshader-Kompilierfehler (`p.z` auf vec2) – Boden blieb leer.
- Geometrie-Warnungen (`toNonIndexed` auf nicht indizierter Geometrie).
- Name-Clash `W3.glowMat` (Lichtpfützen-Material überschrieb das Leuchtmaterial).

## Nicht umgesetzt / ehrliche Grenzen
- Keine GLB-Modelle, keine echten Referenzbilder erhalten (nur Textbeschreibung).
- Bäume wirken noch stilisiert, nicht fotorealistisch; Felder sind jetzt Shader-Muster, keine einzelnen Pflanzen.
- Grundmodelle von Refiner, Trockner, Presse usw. unverändert; Elektrofilter/Kamin 2 der Energiezentrale und einige Annahme-Details liegen in der Ansicht teils verdeckt. Lkw nur um Details ergänzt (Auspuff, Dieseltanks, Kotflügel, Seitenschutz; visuell nicht per Nahaufnahme geprüft), Arbeiter neu modelliert (siehe unten), kein SSAO/Postprocessing; die Wetterstimmung ist nur eine Farb-/Lichtdämpfung.
- Menühintergrund bei neuem Spiel: nur leerer Werkhof, keine Fahrzeuge/Arbeiter/Dampf.
- **Leistung nicht auf iPhone gemessen.** Im Software-Renderer 360–440 ms/Bild über alle Stufen (nicht aussagekräftig).
