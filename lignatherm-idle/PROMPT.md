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
6. **Zuletzt:** „Schick mir den Prompt von der App mit allem, was du gemacht hast, machen wirst, machen musst, plus was ich dir gesagt habe.“ Das ist dieses Dokument.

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

## 4. Aktueller Stand (bereits umgesetzt)

**Ordnerstruktur im Repo (Branch `claude/upbeat-gates-hnkvz7`):**
- `holzfaser-werk/index.html`: erstes Tycoon-Spiel zu Holzfaserdämmplatten (2D, mit Wiki).
- `lignatherm-tycoon/`: detaillierte Prozess-Simulation des echten Werks.
- `lignatherm-idle/`: das aktuelle Idle-Spiel in 3D. `src/game.js` (Logik), `src/world1.js`–`world3.js` (3D), `src/ui.js` (UI), `style.css`, `vendor/three.min.js` (Three.js r128, MIT), `build.py` (baut `index.html`).

**Veröffentlicht als privater Link:** https://claude.ai/artifact/9UVm7mEtx1GoNLENnEX66s

**Spielmechanik (`src/game.js`, unverändert geschützt):**
- Neun Stationen in fester Baureihenfolge: Hackschnitzel-Annahme, Energieanlage, Druckzerfaserung, Trockner, Formstation, Eindampfanlage, Dampfpresse, Säge/Profilierer, Lager/Verladung.
- Jede Station hat Level mit Verbessern (×1/×10/×100/MAX), Mitarbeiter (max. 5, +25 % Kapazität je Person) und Meilensteine (×2 bis ×10).
- Der Durchsatz der Linie ergibt sich aus einem weichen Minimum der Stationskapazitäten, das schwächste Glied ist als „Engpass“ markiert. Der Wert je Einheit steigt mit der letzten gebauten Produktionsstufe.
- Forschung: Verkaufsverhandlung, Prozessoptimierung, Nachtschicht (Offline-Ertrag), Instandhaltungsteam, Zertifikate FSC, natureplus und EPD.
- Ziele mit Belohnung, Boost (×2 für 2 Minuten, 10 Minuten Pause), Störungen (Kapazität 30 %, per Tipp reparieren), Bonus-Münzen, Prestige („Neues Werk“ mit Aktien, je +10 %) und Offline-Fortschritt (bis 8 Stunden).
- Speicherstand in localStorage (`lignatherm_idle_v2`). Alte v1-Spielstände werden übernommen.

**3D-Grafik (`src/world*.js`):**
- Orthografische Iso-Kamera, Hemisphere- und Sonnenlicht, Schatten, Bodentextur mit Straßen, Markierungen, Betonhof, Parkplatz und Erweiterungsfläche. Statische Deko: Bäume, Felsen, Zaun, Autos, Straßenlampen (mit Fortschritt mehr).
- Ein Baukasten für Low-Poly-Modelle, die pro Station zu einem Mesh zusammengefasst werden.
- Alle neun Anlagen als eigene Modelle in vier Ausbaustufen (Level < 10, < 50, < 200, ab 200). Bauplatz mit Baukran für noch nicht gebaute Anlagen.
- Animierte Teile: Walzen, Trommel, Ventilator, Pressentisch, Sägeblatt, Flammenflackern. Förderbänder mit bewegter Textur und Kisten (Instancing), Rohrbrücken, Dampf und Rauch (Partikel-Pool).
- LKW auf drei Spuren mit Abstandsregelung und Kippen/Beladen, Radlader, Gabelstapler, Arbeiter (Instancing), Paletten im Lager (Anzahl nach Füllstand).
- Animationsgeschwindigkeit und Auslastung sind an die Spieldaten gekoppelt. Engpass und Störung zeigen Marker.
- Kamera: Verschieben, Pinch-Zoom, Drehen per Zwei-Finger-Geste und Drehknöpfe, Auto-Framing, sanfter Fokus auf angetippte Anlage, Tippen per Raycast.
- Adaptive Qualität (Auflösung, Schattengröße, Update-Rate, Partikelmenge), 30-FPS-Sparmodus, Vorschaubilder der Modelle als Menü-Icons.

**UI (`src/ui.js`, `style.css`):**
- HUD mit Geld und Einnahmen pro Sekunde, Boost, Ton, Einstellungen, Kamera-Knöpfen, Level-Plaketten und Kaufpreisen über den Anlagen im Spiel.
- Einklappbares Bottom-Sheet mit Station, Anlagenliste, Forschung, Ziele und Werk. SVG-Icons.
- Eingebaute Sounds per WebAudio. Einnahmen-Popups.

**Getestet:** Offline in Chromium (Playwright, SwiftShader) bei 390×844. Keine Konsolenfehler, Kaufen, Bauen, Auswahl per Tipp, Speichern und Laden und Prestige funktionieren.

---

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

## 6. Offene Punkte (noch zu tun)

1. **Performance auf echtem Gerät messen:** Bisher nur mit Software-Rendering getestet, 60 FPS sind nicht bestätigt. Kritisch sind Draw-Calls, Schattenpass und Partikel. Gegebenenfalls LOD ergänzen (Details bei starkem Rauszoomen ausblenden), Schattenkamera dem Bildausschnitt anpassen, Fahrzeuge zu Instancing zusammenfassen.
2. **Fehlende Anlagen als eigene Modelle:** EVOjet/Loosefill-Anlage, Fehlschüttsilo, Brennstoffannahme B51 als eigener Bereich, Filter F1–F4 und Zyklone als sichtbare Gruppe, Vorpresse getrennt von der Formstation, Verpackungsanlage mit Folienwickler.
3. **Visuelle Feinheiten:**
   - Kisten nach Produktstufe einfärben.
   - Mehr LKW-Farbvarianten und eine eigene Lager-Lieferspur.
   - Lagerbestände auch in Silos sichtbar (Füllstandsanzeige).
   - Weichere Fahrzeugkurven, Räder drehen.
   - Optionaler Tag-Nacht-Zyklus mit Lichtern.
   - Sonne/Himmel verbessern.
4. **Level-Plaketten bei vielen gebauten Anlagen:** Beim Rauszoomen überlappen sie. Gruppieren oder bei kleinem Zoom nur Engpass und Störungen anzeigen.
5. **Offline-Gutschrift und Prestige-Reset einzeln testen.** Der Willkommen-zurück-Dialog wurde im letzten Test nicht geprüft.
6. **Balance:** Ein simulierter Bot baute die ersten Stationen in Minuten bis gut einer Stunde, die Dampfpresse nach etwa 6 Stunden. Tempo der Bauphasen, Kosten und Prestige-Schwelle mit echten Spielern abstimmen.
7. **Wissensseite erweitern:** Quellen und Anlagendaten pro Station im Spiel anzeigen und echte vs. Spielwerte klar trennen.
8. **Repo aufräumen:** `README`, Build-Anleitung, ggf. Playwright-Smoke-Test ins Repo aufnehmen.

---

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
