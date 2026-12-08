# Projektdokumentation – Lignatherm Werk-Tycoon (maßgebliche Fassung)

Einzige gültige Projektdoku. Statuskürzel: **✅ fertig & getestet** · **🟡 teilweise** (Umfang genannt) · **⬜ offen** · **⚠ bekannt/nicht belegt**.
Tests: `tests/run_logic.sh` (Logik, headless), `tests/smoke.js` (Playwright, Software-Rendering), `tests/fuzz.js`, `tests/econ_bot.js`, `tests/routes.js`.
Es wurde **keine** Messung auf einem echten iPhone durchgeführt; FPS-Aussagen gelten nur für Software-Rendering im Test.

## Architektur
- Einzeldatei `index.html` (3D mit Three.js r128), gebaut mit `python3 build.py` aus `src/` in fester Reihenfolge: `game.js` (Zustand, Wirtschaft, Prestige, Aufträge), `staff.js`, `lab.js`, `extra.js` (Jahreszeiten, Wartung, Teile, Störungen, Prozess, Buchhaltung, **Zeitsystem**), `world1.js`/`kit.js`/`world1b.js`/`world2.js`/`world3.js` (Renderer, Baukasten, Wetter), `save.js` (**Speicherarchitektur**), `viz.js` (Verläufe, Forschungsbaum), `ui.js`. Alle Module teilen einen globalen Gültigkeitsbereich.
- Interne Typ-IDs (`TYPES[].id`, z. B. `evojet` = „Beleimungsaggregat“) sind stabil und dürfen nie umnummeriert werden.

## Speicherarchitektur ✅ (V3 §31)
- Hauptstand `lignatherm_idle_v4` (roher Zustand, `v:4`, Formatversion `sv:5`), 3 manuelle Slots, 3 rotierende Backups (auto alle 10 min, vor Prestige, vor „Neues Spiel“/Löschen/Laden/Import).
- Prüfung (`validateSave`) + Migration (`migrateSave`, nur anhängen). Defekter Stand → Original wird in `lig_corrupt` gesichert, Wiederherstellung aus letztem brauchbaren Backup, **nie stilles Überschreiben**; ohne Backup wird bis zum bewussten Spielstart nicht gespeichert.
- JSON-Export (Text kopieren) / Import mit Prüfung. ⚠ Der „Datei speichern“-Knopf funktioniert im Artifact-Viewer nicht (Downloads dort gesperrt) – im eigenständigen Browser schon.
- Speicherfehler (z. B. Speicher voll) werden als Hinweis gezeigt statt verschluckt.
- Titelmenü: Weiterspielen/Spielen, Neues Spiel (mit Bestätigung + Backup), Spielstände, Einstellungen, Statistiken (knapp), Hilfe (knapp).

## Zeitsystem ✅ (V3 §30)
Echtzeit (`now()` = Uhr + Versatz `OFFS`), Simulationszeit (fester 0,1-s-Schritt, `simAdvance`, unabhängig von Bildrate und Energiesparmodus), Animationszeit (nur Optik). Pause stoppt Simulation **und** Spieluhr (Aufträge, Bauzeiten), 2×/4× beschleunigen beides. Kein Offline-Verdienst; Hintergrund-Lücken >1,5 s verschieben nur Auftrags-/Ereignisuhren. 🟡 Begrenzter optionaler Offline-Modus nicht gebaut (bewusst: Regel „kein Offline-Verdienst“ bleibt).

## Wirtschaft ✅
Einnahmen = Durchsatz × (1−Auftragsanteil) × Wert × Preisfaktor × Welt × 0,35. Rohstoffpreise **statisch** (nicht an Einnahmen gekoppelt; Materialanteil je Ausbaustufe ≤ 60 %, getestet). Lieferantenkredit = Verbindlichkeit (Kreditlimit, Tilgung) statt Gratisgeld. Buchhaltung: GuV/Bilanz-Karte. Kassenautomatik (Forschung). Aktien erhöhen Einnahmen nicht; nur Prestigestufe-Bonus (+10…50 %).

## Spielinhalte (Stand)
- ✅ 13 Anlagentypen, Bauzeit, Level (Cap-Stufen), Modernisierung, Störungen mit Typen, Ersatzteile, Wartung/Verschleiß.
- ✅ Personal: 5 Rollen, Bewerber, feste Vertragslöhne, Schichtzuteilung (1–3 Schichten), Reparatur-Warteschlange inkl. Teilebedarf.
- ✅ Qualität/Labor/Latex/Reklamation, Rezepte/Dichte, Prozessfenster (vereinfachte Regelstrecke – **keine** physikalische Simulation).
- ✅ Baumodus (verschieben/drehen/einlagern/rückgängig), Grundstückskauf, Layouts, Farbschemata, A*-Rohrrouting.
- ✅ Prestige 1–5 mit Anforderungen, Übernahme von Personal, Branchenwahl (nur Wirtschaftsvarianten).
- ✅ Jahreszeiten/Wetter (Partikel, Bodenfarbe), Tag/Nacht, adaptive Grafikqualität, WebGL-Context-Loss-Wiederherstellung.
- ✅ Forschung (Liste mit Voraussetzungen), Ziele, Tagesaufgaben, Meldungszentrale, Finanzen (Kredit, Konkurrenz, Marktindex).

## Offene V3-Punkte (ehrlicher Status)
| V3 | Thema | Status |
|---|---|---|
| §2 | Schwarze Welt in Screenshots | ⚠ nicht reproduzierbar; abgemildert (sofortiges Neuzeichnen, Context-Loss-Handling). Ursache nicht sicher belegt |
| §3–5,8 | Grafik-/Kartenmodernisierung, Innenansicht, Kamera speichern | 🟡 Schalter „Grafikstil Modern/Klassisch“ (Shader: Trapezblech-Rippung, Kontakt-Schatten am Boden, leicht entsättigte Farben); Vorher/Nachher in `docs/vergleich/`. Unterschied bewusst dezent. Zusätzlich: Rippen als Bump (Normalenstörung im Shader, kein Normal-Map-Asset), Innenansicht (Dächer ausblenden, Einstellungen), Kameraposition speichern/laden (im Spielstand), Safe-Area links/rechts. Modell: Hackschnitzel-Annahme ab Ausbaustufe 1 mit dreiseitiger Annahmehalle, Oberlichtern und Absaugung mit Gewebefilter (`docs/vergleich/annahme_stufe3.png`). Energiezentrale: gedeckte Schiefer-Verkleidung mit orangen Akzentbändern statt Ziegelrot; Refiner: Schalldämmhaube mit Sichtfenster um den Hauptmotor (Vorher/Nachher-Bilder in `docs/vergleich/`). Nur Farb-/Aufbauänderungen, keine neue Geometrie-Qualitätsstufe. ⬜ Straßen-Redesign, echte begehbare Innenräume |
| §6–7 | Gebäudegrundflächen 1×2/2×2, Vorschau, Deko/Zäune | ⬜ |
| §9–10 | UI-Designsystem, Bottom-Sheet-Größen, Netto-HUD | 🟡 Netto-HUD (Netto/s, rot bei Verlust), Sheet-Größen kompakt/mittel/groß (⇕, gemerkt) mit ✕, Titelmenü. ⬜ durchgängiges Designsystem, Safe-Area-Prüfung auf Gerät |
| §11–14 | Echte Materialfluss-Simulation, Absauganlage, Rohr-Verluste/Analyse | ⬜ (Rohrrouting & Verlust je Länge vorhanden) |
| §15 | Buchhaltung | ✅ (GuV/Bilanz-Karte); Journal je Buchung ⬜ |
| §16 | Kasse/Auszahlung | ✅ |
| §17–18 | Abhol-LKW, Fertigwarenlager, Auftragsreservierung/Teillieferung | 🟡 Lager (Stufe 0–5, Kapazität blockiert Auftragsproduktion), reservierte Ware je Auftrag, Teillieferung bei 50 %, Zahlung bei Abholung, Abholzeit nach Spedition/Verkäufern, Restware-Notverkauf. ⬜ 3D-Abholfahrzeuge, Verschmelzung mit Verkäufer-Handel, freie Lagerware außerhalb von Aufträgen |
| §19 | Chargenqualität, Labor als Gebäude | 🟡 Charge je Auftrag (Nr. C-n, Qualitätsschnitt über die Produktionszeit, Ursache der schwächsten Phase), Reklamation bezieht sich auf die Charge, Chargenprotokoll im Labor-Tab. ⬜ Labor als eigenes 3D-Gebäude, Chargen für freie Produktion |
| §20–24 | Mitarbeiterzustände/Bewerberkarten/Urlaub/Sozialgebäude | 🟡 Schichten, Aufgaben, Reparatur, Urlaub (manuell/Auto, Erholungsbedarf senkt Moral, Vertretung durch Reserve, max. 1/3 je Rolle), Pausenraum/Kantine/Betriebsarzt als Menü-Ausbauten. ⬜ Sozialgebäude als 3D-Bauten, Bewerber-Vergleich, sichtbare Aufgabenzustände am Mitarbeiter |
| §25–27 | Leitwarten-Schema mit Live-Charts, Analysekarten, grafischer Forschungsbaum | 🟡 Live-Verläufe (Einnahmen, Netto, Qualität, Silos, Lager; 10 min, nicht gespeichert) in der Leitwarte, grafischer Forschungsbaum (SVG, Spalten nach Abhängigkeit, Detailkarte) mit Listenansicht. ⬜ Anlagen-Schaltbild, Analyse-Kartenansichten auf der 3D-Karte |
| §28 | Prestige-Korrekturen | ✅ |
| §29 | Getrennte Branchenwelten | ⬜ (nur Wirtschaftsvarianten) |
| §30 | Zeitsystem | ✅ |
| §31 | Speicherarchitektur | ✅ |
| §32–34 | Wetter-Feinschliff, Modelle/Animationen, Sound-Kanäle | ⬜ |
| §35 | Langzeit-Balance | 🟡 (Bot-Zeitachse: Brennstoff 6 min … Presse 1058 min, Wasser 2187 min; 13 Meilensteine im Ziele-Tab, einmalig, +1 Ruf, bleiben nach Prestige). ⬜ Seeded-Strategie-Simulationen, weitere Belohnungen |
| §36 | iPhone-Performance | ⚠ ungemessen; nur Software-Rendering-Smoketests |
| §37–38 | Regressionstests | 🟡 (Logik 30+, Smoke 25+, Fuzz, Routen; keine visuellen Vergleichstests) |

## Industrial Simulation 4.0 (Kapitel 41) – Stand
Quellen: `src/sim4.js` (reine Bausteine), `src/ind4.js` (Logik, `S.i4`), `src/ind4ui.js` (Betriebsleitung, Digital Twin), `src/ind4w.js` (Weltteile). Tests: `tests/sim4.js` (33), `tests/ind4.js` (94, headless), `tests/ind4_ui.js` (19, Playwright), `tests/security.js`. Pro Zweig Status/Lücken: `dev/tasks.json` (Command Center, Knoten `i4_*`).
- ✅ automatisch getestet: Zustandsmaschine mit Anfahrketten, OEE (Anlage/Linie), Hazard-Störungen, Modernisierung, Revision/Inbetriebnahme, Redundanz, Energie (Strom ≠ Dampf), Abteilungen, Automatisierungslevel, Gebrauchtmarkt (kein Kauf-/Verkaufsgewinn), Märkte, Versicherung (Wartezeit, Grenze, Ausschluss), Bahn (eine Buchung je Zug), Übernahmen, Management-KI, Speicherstand/Fuzz.
- 🟡 Lücken: 3D nur Platzhalter-Quader (Unternehmensstufen), keine Maschinenoptik für Modernisierungen, keine Filteranlage/Produktwahl, Versicherung nur für Reparaturen angebunden, kein Asset-Streaming, keine Web Worker (kein Nutzen gemessen), Spatial Hash noch nicht eingesetzt, Godot nicht begonnen, CI nur lokal.
- Keine Messung auf einem iPhone; alle Aussagen gelten für Software-Rendering/headless.

### Filteranlage (Gewebefilter)
Neuer Typ `filter` (Index 13, angehängt): 3D-Modell, Absaugleistung/Filterverschmutzung/Reststoffe im HMI, wirkt über `i4Filter()` auf Umwelt und Energie; Umweltzertifikat erfordert laufenden Filter. Getestet: logic, ind4 (101), ind4_ui (19), audit40 (66), sim4 (33), security, fuzz, resources, smoke (Software-Rendering, keine iPhone-Messung).

### Performance-Messung (Audit 40.13)
Werkzeug `tools/perf.js` (Playwright, SwiftShader – nur relative Vergleiche, keine iPhone-Werte). Befund: Das Gelände war ein 900×900-m-Mesh mit 180 000 Dreiecken in einem Stück (nie culled, unabhängig von der Qualität). Änderung: 6×6 Kacheln mit vorberechneten Normalen (Frustum-Culling, keine Nähte), Bodendekor erst ab Qualität „mittel“. Ergebnis (Dreiecke/Frame, vorher→nachher): früh Q1 655k→505k, früh Q3 941k→788k, voll Q1 756k→588k, voll Q3 1089k→933k. Frame-ms im Software-Renderer sind nicht belastbar; echte Gerätemessung steht aus. Offen: Vegetation (~300k Dreiecke bei Q1-Anteil), LOD für Modelle, ~9 MB HTML. Smoke-Test tempo/pause wartet jetzt auf ruhige Frames (Schwelle unverändert 3×).
