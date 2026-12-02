# Prompt: Lignatherm Idle Factory 3D

Dieses Dokument ist ein vollständiger Auftrag für ein Mobile-Spiel. Es fasst zusammen, was der Auftraggeber gewünscht hat, was bereits umgesetzt ist und was noch zu tun ist. Du kannst es einem Coding-Agenten geben, um das Projekt weiterzuführen oder neu aufzubauen.

---

## 1. Rolle und Ziel

Du bist ein Senior-Entwickler für Mobile-Web-Games (Three.js, Spieldesign, Performance). Entwickle und verbessere ein **3D-Idle-Factory-Tycoon für das Smartphone**, das nur für den privaten Gebrauch des Auftraggebers bestimmt ist. Das Spiel soll aussehen und sich anfühlen wie ein professionelles kommerzielles Mobile-Game (Referenz: „Idle Supermarket Tycoon“).

Das Spiel bildet das **echte Werk „Lignatherm“ nach: eine Anlage zur Herstellung von Holzfaserdämmplatten im Trockenverfahren.** Der Spieler baut die Fabrik Anlage für Anlage auf, verdient Geld, stellt Mitarbeiter ein, forscht, erweitert das Werk und gründet es später neu (Prestige).

---

## 2. Was der Auftraggeber gesagt hat (in Reihenfolge)

1. **Erstes Spiel:** „Bau mir ein Spiel, wo ich Holzfasern-Dämmplatten herstelle. Auf dem Handy spielbar. So detailliert wie möglich, Informationen aus dem Netz holen.“
   - Umgesetzt als Tycoon `holzfaser-werk/` mit Wiki, Quellen und Preisen aus dem Netz.
2. **Echtes Werk als Vorlage:** Der Auftraggeber schickte Betriebsunterlagen und Leitsystem-Fotos des eigenen Werks und forderte ein Tycoon-Spiel daraus.
   - Anlagen: Energieanlage, Refiner, EVOjet, GEA-Wasseraufbereitung, Brennstoff, Brennstoffannahme, Hackschnitzelannahme, Silos, Vorpresse, Filter, Dampfpresse, Diagonalsäge, Profilieren, Lagern, LKW-Transport.
   - Umgesetzt als detaillierte Simulation `lignatherm-tycoon/`.
3. **Referenzbilder aus dem App Store (Idle Supermarket Tycoon):** Das Spiel soll so sein, dass man seine eigene Fabrik aufbauen und Geld verdienen kann.
   - Umgesetzt als Idle-Tycoon `lignatherm-idle/` mit Level-Upgrades, Mitarbeitern, Meilensteinen, Forschung und Prestige.
4. **Grafik:** „Dann erstelle Grafiken, bau sie selbst oder nimm sie von einem Tool. Das Spiel wird nur für mich sein. Verbessere den Prompt, den Code, optimiere alles, führe es aus.“
5. **Komplettes 3D-Grafik-Update** (Details in Abschnitt 5). Wichtigste Punkte:
   - Eine echte isometrische 3D-Welt mit orthografischer Kamera, Beleuchtung, Schatten und Low-Poly-Modellen.
   - Ein lebendiges Industriegelände mit Straßen, Hallen, Parkplatz und Verladung.
   - Jede Anlage individuell modelliert.
   - Animierte Fahrzeuge, Förderbänder und Dampf, die an die Produktionsdaten gekoppelt sind.
   - Touch-Kamera mit Zoom, Verschieben und Drehen.
   - Ein Mobile-Game-UI statt einer Webseite.
   - Sichtbarer Fortschritt durch Level.
   - Performance-Optimierung.
   - Bestehende Spiellogik schützen.
   - Selbstständige Qualitätskontrolle.
   - „Implementiere es tatsächlich, kein Plan, kein Mockup.“
6. **Nach dem 3D-Update:** Echte Modelle statt Baukasten, höchste Grafikleistung, mehr Herausforderungen, Kasse mit Füllkreis statt Sofortgeld, kein Verdienst offline, Titelbildschirm, echte Prozesskette (LKW nur Hackschnitzel/Brennstoff, Energieanlage → Dampf, Refiner → Blowline → Trockner → EVOjet → Vorpresse → Streuen mit Sensoren → Dampfpresse mit Latex → Diagonalsäge → Profilierung → Verpackung → Lager), frei platzierbare Zusatzmaschinen.
7. **Zuletzt:** „Schick mir den Prompt von der App mit allem, was du gemacht hast, machen wirst, machen musst, plus was ich dir gesagt habe.“ Das ist dieses Dokument.

---

## 3. Echte Anlagendaten (Betriebsunterlagen des Auftraggebers)

Diese Zahlen stammen aus den Unterlagen. Spiel-Beschreibungen und Wissenstexte sollen sie verwenden.

**Standort und Linie:** Lignatherm AG, Küssnacht (Schweiz). Das Leitsystem ist Dieffenbacher ProGuide (Menüs: Sägen, Formstrang, Formstation, Leimdosierung, Trockner, Materialanlieferung/-Lagerung, Absaugung, Rezept). Die Linie ist eine Trockenverfahren-Faserplattenlinie.

**Hackschnitzel-Annahme und Silos:**
- LKW-Abkippstellen B21 (Hackschnitzel) und B51 (Brennstoff) mit Walzensieb.
- Silos 1–3 für Hackschnitzel, Silo 4 für Brennstoff.
- Fördergeschwindigkeiten laut Leitsystem bis Qmax 320 m³/h.

**Druckzerfaserung (ANDRITZ):**
- Faserproduktion 3–10 t atro/h, ca. 228 t/Tag Holzbedarf, Betrieb 3 Schichten, 7 Tage, effektiv ca. 95 %.
- Hackschnitzel 20–26 mm lang, 3–8 mm dick, Rindenanteil < 0,5 %, Schüttgewicht 140–160 kg/m³ atro, Nadelholz 80–100 %.
- Ablauf: Vordämpfbehälter (ca. 15 min atmosphärisch) → Stopfschnecke → vertikaler Kocher (ca. 4 min unter Druck) → Austragseinheit → C-Feeder → Einspeiseschnecke → Einscheibendruckrefiner → Fingerblasventil → Faserweiche → Startzyklon.
- Frischdampf ca. 395–460 kg/t Faser (max. 560), Dampf 16 bar(g), mittlerer Betriebsdruck 9,5 bar, max. 11 bar.
- Refiner-Hauptmotor max. 1.600 kW.

**Energieanlage (Dieffenbacher Rostfeuerung):**
- Dampfkessel 31,7 t/h, Feuerungsleistung 23,1 MW, 20 bar / 217 °C, max. 26 bar / 240 °C, Wirkungsgrad ca. 85,6 %.
- Thermische Leistung: Trockner 10,3 MW, Prozessdampferzeuger 8,4 MW, Warmwasserkondensator 4,3 MW.
- Feuerleistungsdiagramm: 100 % = 23 MW, 81 %, 60 %, 40 % (9,2 MW), mindestens 30 % (6,9 MW).
- Grenzwerte (mg/Nm³, 11 % O₂): Staub 10, CO 150, HCl 30, SOx 250, NOx 150, NH₃ 30.
- Brennstoffe:
  - Hackschnitzel, Rinde, Altholz bis A3, Grünschnitt (max. 25 %), Siebüberlauf (max. 10 %).
  - Konzentrat aus der Eindampfanlage (max. 400 kg/h, 30 % TS), Holzfasern bis 5 MW.
  - Referenz Hu 10,5 MJ/kg bei 37,5 % Wasser.
  - Erdgas nur zum Zünden.
- Weitere Komponenten: SNCR mit Harnstoff, Gewebefilter, Natriumbicarbonat, Aschesilo mit LKW-Verladung, Rußbläser, Nassentascher, Speisewasser, Economiser.

**Eindampfanlage (GEA) und Wasser:**
- Holzpresswasser (Vorlage B01, 250 m³) → Dekanter → Fallstromverdampfer W01 mit Brüdenverdichter V01.
- Konzentrat ca. 350 kg/h bei ca. 25 % TS zur Verbrennung, Kondensat zum Speisewassertank B07 (250 m³).
- Frischdampf ca. 11,5 t/h (20 bar, 215 °C) → Prozessdampf ca. 10,7 t/h (16 bar, 204 °C).
- CIP-Reinigung mit Säure und Lauge. Umkehrosmose für Kesselspeisewasser.

**Formstrang (Leitsystem):**
- Geschwindigkeit ca. 150 mm/s, Trennmittel 12 g/m², Latex 20 g/m², Pressenkraft 60 %.
- Fehlschüttsilo mit Austrag zu Brennstoff, Dump oder Loosefill/EVOjet. Was EVOjet genau macht, ist laut Schema nur vermutet.
- Not-Halt mit Neustart-Verriegelung („Neustart mit START“).

Preise, Löhne, Plattenformat und Spielwerte sind frei erfunden und müssen im Spiel als solche gekennzeichnet sein.

---

## 4. Aktueller Stand (Version 2.0, umgesetzt)

**Repo (Branch `claude/upbeat-gates-hnkvz7`):** `holzfaser-werk/` (erstes 2D-Spiel), `lignatherm-tycoon/` (Prozess-Simulation), `lignatherm-idle/` (aktuelles 3D-Spiel: `src/game.js` Logik, `src/world1.js`/`kit.js`/`world1b.js`/`world2.js`/`world3.js` 3D, `src/ui.js` UI, `build.py`, `tests/smoke.js`). Privater Link: https://claude.ai/artifact/9UVm7mEtx1GoNLENnEX66s

**Spielregeln:**
- Anlagentypen in fester Reihenfolge: Hackschnitzel-Annahme, Brennstoff-Annahme, Energieanlage, Refiner, Trockner, EVOjet (Faserbunker + Beleimung), Formstation (Faserbunker, Streuer, Sensoren, Vorpresse), Dampfpresse (mit Latex-Sprühstation), Eindampfanlage, Diagonalsäge, Profilierung, Verpackung/Palettierung, Fertigwarenlager.
- Jede Maschine hat Level, Level-Grenze (Modernisierung mit Bauzeit), Mitarbeiter, Bauzeit, Störungen. Zusatzmaschinen eines Typs (3–4) werden im Raster (30 Felder) frei platziert; sie erhöhen die Typkapazität.
- Durchsatz = weiches Minimum der Typkapazitäten der Kette; Engpass wird markiert.
- Einnahmen laufen in eine Kasse (Füllkreis, Auszahlung per Tipp bei vollem Kreis). Kein Verdienst offline; Bau, Umbau und Forschung laufen per Uhr weiter.
- Forschung mit Wartezeit (1 Labor, 2. ab 5 Aktien), Kundenaufträge (Menge in Frist), Marktereignisse, Ziele (+1,5 % dauerhaft), Prestige (Aktien +10 %).
- Titelbildschirm vor der Spielwelt; Spielstand `lignatherm_idle_v4`.

**Logistik:** Hackschnitzel- und Brennstoff-Silo haben Füllstände; unter 10 % steht die Produktion bis 25 %. LKW-Flotte (Volumen, Tempo, Fahrer, Parkplatz) wird mit Geld ausgebaut, Entlade-Ring über dem LKW, wartende LKW stehen auf dem Parkplatz. Anlagen verändern sich in 7 Ausbaustufen sichtbar.

**Prozess in der 3D-Welt:** LKW bringen nur Hackschnitzel und Brennstoff. Energieanlage erzeugt Dampf, der per Rohrnetz zu Refiner, Trockner und Dampfpresse geht. Fasern laufen durch isolierte Blowlines (Refiner → Trockner → EVOjet → Formstation) mit sichtbaren Partikeln; Platten laufen über Förderbänder durch Presse, Säge, Profilierung, Verpackung (Roboter, Kantenschutz, Umreifung, Folierer) ins Lager.

**Grafik/Performance:** Three.js, prozedurale Low-Poly-Modelle mit Detail-Shader, statische Schatten, Instancing, adaptive Qualität (Stufen niedrig–ultra), Tag-Nacht-Zyklus, Umland mit Feldern, Fluss, Hügeln, Wald.

## 5. Anforderungen aus dem 3D-Update (verbindliche Qualitätsvorgabe)

**Grafik:** Echte 3D-Geometrie, orthografische Iso-Perspektive, Lichter, Schatten, Materialien und Tiefenwirkung. Keine Würfel, Emojis oder Platzhalter als Endergebnis. Eigene prozedurale Modelle oder rechtlich zulässige Assets.

**Gelände:** Asphaltstraßen mit Markierungen, Industrie- und Lagerhallen, Parkplätze, LKW-Verladestationen, Bäume, Grünflächen, Felsen, Rohrleitungen, Silos, Tanks, Förderbänder, Materiallager, sichtbare Erweiterungsflächen, Beleuchtung.

**Anlagen:** Hackschnitzel-Annahme, Walzensieb, Silos, Vordämpfbehälter, Stopfschnecke, Kocher, Austragsschnecke, Refiner, Trockner, Fasertransport, Energiezentrale, Produktionslinien, Verpackungsanlage, Fertigwarenlager, LKW-Verladung. Jede muss optisch unterscheidbar sein.

**Animationen:** LKW liefern und laden ab, Radlader fahren Hackschnitzel, Gabelstapler bewegen Produkte, Förderbänder transportieren sichtbares Material, Maschinen mit mechanischen Teilen, Dampf, wachsende und schrumpfende Lagerbestände, Geschwindigkeit nach Produktionsdaten, Engpässe und Unterbrüche sichtbar.

**Kamera:** Flüssiger Zwei-Finger-Zoom, freies Verschieben, optionales Drehen, Tippen öffnet das Upgrade-Menü, sanfte Übergänge, Auto-Fokus.

**UI:** Kompakte Ressourcenleiste, eigene Icons statt Emojis, hochwertige Buttons, kaufbare Erweiterungsflächen in der Welt, Level über den Anlagen, animierte Einnahmen und Upgrade-Effekte, einklappbare Produktionsinfos, möglichst viel Fläche für die 3D-Welt. Es soll wie ein Mobile-Game aussehen, nicht wie eine Webseite.

**Sichtbarer Fortschritt:** Größe und Aussehen der Maschinen, Anzahl der Bänder, Produktionsgeschwindigkeit, Lagerkapazität, Anzahl der Fahrzeuge, Gebäudeausstattung, Automatisierung, Beleuchtung.

**Performance:** GPU-Instancing, Object Pooling, Level of Detail, optimierte Schatten, effiziente Texturen, Frustum Culling, adaptive Qualität, Ziel 60 FPS auf starken Smartphones, ohne unnötige Neuberechnungen und mit geringem Akkuverbrauch.

**Schutz:** Funktionierende Spielmechanik, Berechnungen, Forschung, Mitarbeiter, Upgrades, Spielstände und Wirtschaft erhalten. Logik und Darstellung sauber trennen. Altes Rendering erst entfernen, wenn der Ersatz getestet ist.

**Qualitätskontrolle nach jeder Phase:** Grafik, Stil, Performance, Animationen, Darstellungsfehler, Mobile-Kompatibilität, Spiellogik, Spielstände, Bedienbarkeit. Fehler selbst beheben und Regressionstests durchführen.

---

## 6. Offene Punkte

1. Messung der Framerate auf einem echten iPhone (bisher nur Software-Rendering). Wenn nötig LOD und weniger Details.
2. EVOjet-Modell ist nach dem Dieffenbacher-Produkttext gebaut; mit echten Anlagenunterlagen gegenprüfen. Ebenso Refiner/Blowline/Vorpresse/Dampfpresse/Latex (keine belastbaren Webquellen gefunden).
3. LKW wechseln sanft in die Ladebucht, echte Kurven fehlen weiter; Waage und Pförtner sind Deko.
4. Balance mit echten Spielern abstimmen (Bot ohne Kreis-Abholung und Aufträge: Refiner nach ca. 1 h, Lager nach über 60 h).
5. (erledigt) Kundenaufträge nennen jetzt Produktvarianten (glatt, Latex, Nut & Feder, palettiert) je nach gebauter Anlage.

## 7. Akzeptanzkriterien

- Spiel startet auf dem iPhone-Browser ohne Fehler und läuft flüssig. Qualität regelt sich selbst nach unten, wenn nötig.
- Alle neun Anlagen sind klar unterscheidbar, wachsen sichtbar mit dem Level und laufen sichtbar im Takt der Produktion.
- Tippen auf eine Anlage oder ein Label öffnet das Menü mit Verbessern, Mitarbeitern und Reparatur. Zoom, Verschieben und Drehen fühlen sich flüssig an.
- Wirtschaft, Forschung, Ziele, Prestige, Offline-Gutschrift und Speichern funktionieren und werden bei jeder Änderung regressionsgetestet.
- Keine Emojis, Würfel-Platzhalter oder statischen Attrappen in der Welt.
- Echte Anlagendaten sind im Spiel als solche erkennbar, erfundene Werte als Spielwerte gekennzeichnet.

---

## 8. Technische Hinweise

- Build: `python3 build.py` (fügt CSS, Three.js r128 und alle Module zu `index.html` zusammen).
- Test: Playwright mit Chromium und den Flags `--use-gl=swiftshader --enable-webgl --ignore-gpu-blocklist`. Skripte rufen `window.G` auf (`G.S` Spielstand, `G.W3` Welt, `G.selectStation(i)`, `G.openSheet(name)`).
- Veröffentlichung: als privates Artifact (CSP erlaubt keine fremden Ressourcen, daher ist alles in einer Datei).
- Die Spiellogik darf keine Render-Abhängigkeit bekommen. Neue Effekte laufen über das `FX`-Interface in `ui.js`.
