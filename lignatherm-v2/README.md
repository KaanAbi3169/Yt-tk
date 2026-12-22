# Lignatherm Werk 2 (Neuaufbau)

Komplett neu gebaut, das alte Spiel in `../lignatherm-idle` bleibt unverändert.
Ein Werk für Holzfaser-Dämmplatten: Hackschnitzel-Annahme → Siebung & Silos → Refiner & Trockner → Leim, Form & Presse → Säge, Profil & Lager (nach dem echten Trockenverfahren).

## Warum so gebaut (Recherche, Kurzfassung)
- Idle-/Tycoon-Schleife: erzeugen → investieren → schneller erzeugen; Kosten wachsen exponentiell, Erträge linear.
- Spieler müssen Ursache und Wirkung *sehen*: Engpass-Anzeige, Status je Gebäude, Erlös-Popups am Dock.
- Geordnetes Raster/feste Straßen statt freier Platzierung → keine überlappenden Gebäude, keine Wegfindungsfehler.
- UI zuerst: große Knöpfe, ein Bildschirm, kein Menü-Dschungel.

## Fehlerklassen, die der Aufbau ausschließt
| Problem | Gegenmaßnahme |
|---|---|
| Geld verdoppeln | Geld = ganze Cent; nur `earn()`/`spend()`; Kauf bucht atomar; Ziele einmalig; Bilanz `money = start + verdient − ausgegeben` wird in 20.000 Zufallsläufen nach jedem Schritt geprüft |
| Ware entsteht/verschwindet | Bestände nur ganzzahlig und nur verschoben; Bilanz je Stufe im Audit |
| Spielstand manipulieren / mehrfach laden | Prüfsumme + Schema-Validierung; Offline-Zeit gedeckelt (8 h, 50 %), danach neu gestempelt |
| LKW zittern/hin und her | Fahrzeug = nur Bogenlänge `s` auf fester Strecke, monoton steigend; Darstellung interpoliert zwischen zwei Schritten |
| LKW überlappen / Dock doppelt belegt | harter Mindestabstand, höchstens ein LKW im Dock (Audit + Messung im Browser) |
| Nicht reproduzierbar | fester Zeitschritt, eigener Zufallsgenerator im Spielstand |

## Struktur
- `src/core.js` reine Logik (läuft auch in Node)
- `src/view.js` Three.js-Darstellung (liest nur)
- `src/ui.js` Oberfläche, Speichern, Schleife
- `build.js` → `index.html` (eine Datei, offline)
- `run_tests.sh` alle Tests (`FUZZ=20000` für den großen Lauf)

## Stand ehrlich
Gemessen/geprüft: Logik-Invarianten, Speichern/Laden, Klick-Angriffe, Fahrzeugbewegung im Browser (Software-Rendering).
Nicht geprüft: echte iPhone-Leistung und Touch-Gefühl, Balancing über Stunden hinaus (Bot-Simulation zeigt nur eine Richtung).

## Das Werk (nach den echten Unterlagen)
Vorlage sind die Leitwarten-Fließbilder (Dieffenbacher ProGuide), das Anlagenhandbuch Druckzerfaserung und die Gesamtanlage REV E. Fünf Spielstufen bilden den Trockenverfahren-Prozess ab:
1. **Hackschnitzel-Annahme** – Abkippstelle mit Schubboden-Bunker, Walzensieb, Band zur Rohrbrücke
2. **Siebung & Silos** – Silos 1–3 mit Kopfband und Austragsband
3. **Refiner & Trockner** – Vordämpfbehälter, Kocher, Refiner mit Hauptmotor, Blowline, Rohrstromtrockner, Zyklone
4. **Leim, Form & Presse** – Faserbunker, Beleimung (EVOjet), Formstation, Presse
5. **Säge, Profil & Lager** – Halle mit Verladetoren, Hochregallager, Absaugung

Dazu Kraftwerk (Dampf), Gewebefilter F1–F4 und Labor. `src/plant.js` zeichnet die **Rohrbrücke** (Dampf, pneumatische Faserleitung, Absaugung zu den Filtern, Hackschnitzelbänder, Rohplatten-Rollenbahn) mit Materialströmen, die nur laufen, wenn die Stufe wirklich läuft, und die **Mitarbeiter** (je Stufe 2–4, nach Ausbaustufe). Bei einer Störung laufen zwei Leute zur betroffenen Anlage und arbeiten dort, bis sie wieder läuft. Das ist reine Optik und ändert nie den Spielstand. Nicht nachgebildet: Maße und Maschinenlayout 1:1 (die PDFs sind Pläne/Handbücher, die Modelle sind spielgerechte Vereinfachungen).
Modelle: `tools/blender/buildings3.py` (`annahme silos refiner form ship filter`), `truck_in` in `buildings.py`.

## 3D-Modelle (Blender)
Die Gebäude und LKW sind echte Blender-Modelle (Geometrie, keine Bildtricks): `models/*.glb`, eingebettet in `index.html`.
Quelle: `tools/blender/lib.py` + `buildings.py`, headless mit dem pip-Modul `bpy` (Blender 5.1):
```
python3 -m venv /tmp/bv && /tmp/bv/bin/pip install bpy==5.1.2
PREVIEW_DIR=/tmp /tmp/bv/bin/python tools/blender/buildings.py            # alle; oder einzeln: hackerei faserwerk presse versand platz truck_in truck_out
node build.js
```
Rückfall: lädt ein Modell nicht, bleibt die prozedurale Variante aus `src/art.js` sichtbar. Dynamische Teile (Holzstapel, Paletten, Dampf, Ausbaustufen) bleiben im Spiel erzeugt, weil sie vom Spielstand abhängen.

## Spielmechanik (Stand jetzt)
- Produktionskette Rundholz → Hackschnitzel → Fasern → Platten → Verkauf, LKW fahren nur vorwärts auf festen Strecken.
- **Strom:** jede laufende Anlage zieht kW, Preis schwankt jede Minute (×0,8–1,6); Biomasse-Kraftwerk senkt die Kosten (−10 % je Stufe). Geld kann nie ins Minus rutschen.
- **Störungen:** alle ca. 2–4 min steht eine Anlage; Antippen repariert sofort, sonst Selbstreparatur (90 s, mit „Instandhaltung“ schneller/seltener). Neue Spiele haben 2 min Schonzeit.
- **Turbo ⚡:** 30 s ×1,5 Tempo bei doppeltem Strom, danach 150 s Pause.
- **Aufträge:** Kundenbestellung mit Frist, Bonus bei Erfüllung (max. 3 offen).
- **Labor:** Flex- (×1,9 Preis) und Aufdach-Platte (×3,4), Presse dafür 75 % / 50 % Tempo; Forschung bleibt beim Neuen Werk.
- **Neues Werk (Prestige):** Anteile à +10 % Erlös.
- **Tempo:** Kosten wachsen mit ×1,29–1,31 je Stufe, Leistung mit Meilensteinen ×1,35 alle 10 Stufen; der Test „Tempo“ stellt sicher, dass selbst die beste Spielweise nach 2 h nicht alles ausgebaut hat.
- Ton: live erzeugt (WebAudio), abschaltbar unter System. Grafik reduziert sich automatisch, wenn die Bildrate dauerhaft unter ~28 fps fällt.

## Tests (`./run_tests.sh`, groß: `FUZZ=20000 ./run_tests.sh`)
Werk (Modelle, Materialströme, Mitarbeiter, Störungseinsatz, Draw-Calls) · Kern (22 Tests inkl. Fuzz mit Bilanzprüfung nach jedem Schritt) · UI-Angriffe (Dauerklick, doppelte Belohnung, Neuladen, manipulierter Spielstand) · Fahrzeuge im echten Renderer (kein Rückwärtsfahren, keine Überlappung, kein Ruckeln) · Kamera per Touch · Dauertest (≈10 h Spielzeit mit Bot, Bilanz, Objekt- und Speicherwachstum).
Alle Browser-Tests laufen mit Software-Rendering: sie prüfen Logik und relative Werte, **keine** iPhone-Bildraten.
