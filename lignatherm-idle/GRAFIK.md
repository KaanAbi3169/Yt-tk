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

## Korrekturauftrag: Clipping, Footprints, Kleingebäude, NPCs (Stand dieser Runde)
**Maßstab (1 Einheit = 1 m)** – `W3.SCALE` in `src/site.js`: Person 1,8 · Tür 2,1 · Zaun 2,4 · Bordstein 0,15 · Fahrgasse 3,4 · Bauplatz 9,6 (Zelle 13) · Laterne 6 · LKW 2,5×4,0. Hinweis: Hallen-/Silo-/Tankmaße der Anlagen wurden nicht einzeln auf Realwerte nachgemessen (stilisiertes Spiel-Maß).
**Footprint-Daten** (`W3.FP`, `W3.limits`, `W3.fitUnit`): technischer Bauplatz ±4,8 m · max. visueller Hüllraum ±(6,5−0,55) m je Zelle, am Rand zusätzlich Zaunabstand 1,2 m · Mindestskalierung 0,72. `fitUnit` misst die echten Weltvertices (Perzentil) jedes Modells, verschiebt/skaliert es in den Hüllraum und schreibt Emitter/Leuchtfeuer um. Ergebnis je Anlage in `W3.fits[i]` (visualBounds, Skalierung, Überstand).
**Navigation** (`src/npc.js`): 0,5-m-Raster, Sperrflächen = Zaunschutzzone 1,2 m, Bauplatz+Hüllraum aller Anlagen (+0,3 m), Laternen, Paletten/Schilder; Abstandsfeld, A* mit Abstandsstrafe, Sichtlinien-Glättung. Pro Anlage (`W3.service[i]`): Stand-, Inspektions-, Reparatur-, Reinigungspunkte und Eingangspunkt, alle auf freien Zellen außerhalb des Bordsteins. `W3.navDebug(true)` zeigt Sperrflächen (rot) und Punkte (`docs/grafik/nav_debug.png`).
**NPCs**: neue Modelle (1,8 m, Helm/Weste/Handschuhe/Sicherheitsschuhe, Gesicht, Rollenrequisiten), 6 Rollen mit eigener Farbpalette; Animationen: Gehen, Stehen, Steuern, Kontrollieren, Reinigen, Reparieren, Tragen; Operatoren zyklisch Steuern→Kontrolle→Steuern→Reinigen, andere Rollen Rundgang; temporäre Mechaniker bei Reparaturen inkl. Dampf/„Reparatur x %“.
**Grenzen (ehrlich)**: Förderbänder sind jetzt Sperrflächen (Blaslinien hängen auf 3,6 m und bleiben begehbar); Kleingebäude sind weiter aus Boxen gebaut (jetzt mit Fenstern, Türen, Sockel, Dach, Klimagerät), keine importierten Hochglanz-Modelle; Refiner auf 0,89 skaliert (Motor nach innen versetzt); NPCs weichen einander aus und belegen Punkte exklusiv. Keine FPS-Messung auf dem iPhone.

### Maßprüfung der Anlagen (gemessen, `W3.fits` + `stationTop`, Breite × Tiefe × Höhe in m)
Annahme 11,2×11,3×18,3 · Brennstoff 10,2×8,4×7 · Energie 11,4×9,4×32 · Refiner 11,9×7,3×21 · Trockner 11,9×8,8×11 · Evojet 10,8×9,2×10 · Formstation 11,9×8,1×9,5 · Presse 11,6×7,9×16 · Wasser 9,3×9,4×22 · Säge 9,5×9,1×8 · Profil 9,7×9,1×8 · Verpackung 10,2×7,1×7 · Lager 9,7×8,9×12,2.
Bewertung: Verhältnis zu Person (1,8) / Tür (2,1) / Zaun (2,4) stimmt (Hallen 7–8 m ≈ 4 Personenhöhen, Kamin 32 m). Grundflächen sind gegenüber einem echten Werk bewusst gestaucht (Spielmaß, 9,6-m-Bauplatz); Silos/Tanks haben 2,4–3,2 m Durchmesser und sind damit kleiner als echte Industriesilos. Das wurde bewusst nicht vergrößert, weil sonst der Bauplatz überschritten würde.
Modelle: Gliedmaßen der Mitarbeiter jetzt rund (Zylinder statt Box), Hand mit Daumen.

**Mitarbeiter (Nachtrag):** Individuelle Hautfarben (4) und Haarfarben (7) über getrennte Kopf-/Haar-Meshes, Körperbreite/-höhe je Person leicht variiert (±5–10 %), Schulterkappen; Hartes Auseinanderschieben von Mitarbeitern (Mindestabstand 0,55 m). Behobener Fehler: ein falsch verankerter Schulter-Zylinder ragte als waagerechter Arm seitlich heraus. Helme/Kittel sind leicht cremefarben, weil der Material-Shader sonst reines Weiß als Metall behandelt (grau). Bilder: `docs/grafik/mitarbeiter_rollen.png`, `mitarbeiter_reparatur.png`.

**Messung Mitarbeiter-System (nur Desktop-Headless, Software-Rendering – KEINE iPhone-Aussage):** 36 Mitarbeiter, 13 Anlagen: NPC-Logik+Animation 0,6 ms/Frame CPU, gesamt 148 Draw-Calls (davon ≈30 Mitarbeiter-Meshes, Meshes ohne Instanzen werden nicht gezeichnet), 0,81 Mio. Dreiecke pro Frame in der Szene. Echte FPS auf dem iPhone sind noch zu messen.

**Nachtrag (Punkte 2–4 der Restliste):** Bürogebäude jetzt mit `K.cabin` (zwei Fensterreihen, Eingang mit Vordach, Lüftung, Klimagerät, Dachdetails; `docs/grafik/buero_neu.png`). Markierte Fußwege (grüner Gehstreifen mit weißen Kanten entlang aller Fahrgassen, Zebrastreifen an den Querungen; `W3.buildWalkways`, `docs/grafik/fusswege.png`); die Wegsuche bevorzugt Gehstreifen (Kosten ×0,7). Neue Hintergrundfigur „Schichtleiter“ (rote Helm, gelbe Weste, erscheint ab 6 Mitarbeitern im Dienst, kein Spielstand-Bezug). Lab/Verkauf tragen beim Gehen sichtbar eine Kiste. Nicht umgesetzt: Wege zu Gebäuden außerhalb des Zauns; weitere kleine Nebenobjekte (kleine Lager) nicht einzeln überarbeitet.
