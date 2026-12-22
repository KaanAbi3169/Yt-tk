# Lignatherm Werk 2 (Neuaufbau)

Komplett neu gebaut, das alte Spiel in `../lignatherm-idle` bleibt unverändert.
Ein Werk für Holzfaser-Dämmplatten: Rundholz → Hackschnitzel → Holzfaser → Platten → Versand.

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

## 3D-Modelle (Blender)
Die Gebäude und LKW sind echte Blender-Modelle (Geometrie, keine Bildtricks): `models/*.glb`, eingebettet in `index.html`.
Quelle: `tools/blender/lib.py` + `buildings.py`, headless mit dem pip-Modul `bpy` (Blender 5.1):
```
python3 -m venv /tmp/bv && /tmp/bv/bin/pip install bpy==5.1.2
PREVIEW_DIR=/tmp /tmp/bv/bin/python tools/blender/buildings.py            # alle; oder einzeln: hackerei faserwerk presse versand platz truck_in truck_out
node build.js
```
Rückfall: lädt ein Modell nicht, bleibt die prozedurale Variante aus `src/art.js` sichtbar. Dynamische Teile (Holzstapel, Paletten, Dampf, Ausbaustufen) bleiben im Spiel erzeugt, weil sie vom Spielstand abhängen.
