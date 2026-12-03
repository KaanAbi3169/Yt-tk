# Assets und Lizenzen

## Texturen (eingebettet in `src/assets.js`, erzeugt mit `tools/pack_textures.py`)
Alle von **ambientCG** (https://ambientcg.com), Lizenz **CC0 1.0** (frei, auch kommerziell, keine Namensnennung nötig). Verwendet werden Color- und NormalGL-Karten, als JPEG verkleinert/komprimiert.

| Verwendung | ambientCG-Material |
|---|---|
| Gras (+Normal) | Grass004 |
| Gras-Variante | Grass001 |
| Moos / Erde | Ground037, Ground054 |
| Asphalt (+Normal) | Asphalt031 |
| Beton (+Normal) | Concrete034 |
| Fels (+Normal) | Rock030 |
| Schotter (+Normal) | Gravel023 |

## Modelle
Keine GLB/GLTF-Dateien. Alle Gebäude, Maschinen, Bäume, Fahrzeuge, Masten, Häuser entstehen **prozedural im Code** (`src/kit.js`, `src/world*.js`, `src/env.js`). Gründe: ein einzelnes Offline-HTML ohne Build-Kette (Three.js r128), kein Blender in der Arbeitsumgebung, keine nachgeprüfte Lizenzlage für fremde Modelle. Fremdmodelle wurden **nicht** übernommen. Seit der Modell-Pipeline (`src/models.js`, `vendor/GLTFLoader.js` + `SkeletonUtils.js`, three r128 examples, MIT; GLTFLoader nutzt dort bewusst immer `TextureLoader`, damit eingebettete Texturen auch unter `file://` laden) können eigene GLB-Dateien aus `models/` verwendet werden – siehe `models/README.md`. Aktuell ist `models/` leer.

## Schriften / Icons
Systemschrift (`system-ui`), Icons als eigene SVG-Pfade im Code.

## Three.js
`vendor/three.min.js`, r128, MIT-Lizenz.
