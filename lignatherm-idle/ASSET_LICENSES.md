# Asset-Lizenzen (Testscene `models/test_*.glb`)
Alle Modelle lokal gespeichert (kein Laufzeit-Download). Änderungen durch uns: Texturen verkleinert (512–1024 px) und nach WebP, Duplikate entfernt, teils Dreiecke reduziert (gltf-transform), Skalierung/Tönung im Spiel.

| Datei | Name | Urheber | Quelle | Lizenz | Namensnennung nötig |
|---|---|---|---|---|---|
| test_factory | Old Industrial Building (Dreiecke 67k→~13k) | Hrvoje Wächter | https://sketchfab.com/3d-models/old-industrial-building-0dafa7aaadfd4666bb4a32776c84b14e | CC BY 4.0 | ja |
| test_forklift | Forklift Truck | louis-muir | https://sketchfab.com/3d-models/forklift-truck-060f3f8bc7de4e6ca2f348d414702e9d | CC BY 4.0 | ja |
| test_trailer | Truck Trailer | cmitche1 | https://sketchfab.com/3d-models/truck-trailer-cd9a5677626f4b648a4a3b1e0d9ca5b9 | CC BY 4.0 | ja |
| test_worker | Low-Poly Construction workers (animated) | Jungle Jim | https://sketchfab.com/3d-models/low-poly-construction-workers-animated-7b62e6e1b58c476f8b421dd007a4ff90 | CC BY 4.0 | ja |
| test_truck | MAN TGX 2010 V8 – High-Detail Semi-Truck (Dreiecke halbiert) | DevPoly3D | https://sketchfab.com/3d-models/man-tgx-2010-v8-high-detail-semi-truck-34ce748d9a4b4de7b035cfe5cb97f5d1 | CC BY 4.0 | ja |
| test_loader | Wheel Loader | doty_aecom | https://sketchfab.com/3d-models/wheel-loader-a294549f416149ad823dddf804f69610 | CC BY 4.0 | ja |
| test_silo | Low Poly Silo | CevoCreative | https://sketchfab.com/3d-models/low-poly-silo-a7814afddf2b4736a65e551a4e8ff1ed | CC BY 4.0 | ja |
| test_street_lamp_01, _utility_box_02, _portable_generator, _Barrel_01, _plastic_crate_03, _concrete_road_barrier_02, _modular_chainlink_fence, _shrub_03, _shrub_04, _fern_02 | Poly-Haven-Modelle (Autoren u. a. Josh Dean) | siehe assets/catalog.json | https://polyhaven.com/a/<id> | CC0 | nein |

Geprüft, aber **nicht** verwendet: Kenney City Kit Industrial / Factory Kit (CC0, aber Spielzeug-Stil, nicht semi-realistisch), OpenGameArt-Fahrzeugpakete (FBX, einfache Low-Poly), 2021 Volvo FH (verpixelte Textur) und Day Cab Semi Truck (untexturiert) → abgelehnt.
Sketchfab-Downloads liefen über die offizielle API mit dem vom Nutzer hinterlegten Token. Mixamo/Fab/CGTrader/TurboSquid benötigen Login/Freigabe und wurden nicht verwendet.
Tools: `tools/procure.py` (Poly Haven, Katalog `assets/catalog.json`), `tools/optimize.sh` (gltf-transform).

## Universal Animation Library [Standard] – Quaternius (CC0 1.0)
Quelle: https://quaternius.itch.io/universal-animation-library · hochgeladen vom Nutzer · Datei `assets/animations/ual_subset_mannequin.glb` (Auswahl/Umbenennung der Clips per `tools/anim_subset.mjs`: idle, walk, work=Interact, inspect=Idle_Torch, repair=Fixing_Kneeling, clean=Push, carry=Walk_Formal). Keine Namensnennung nötig.

## Universal Base Characters [Standard] (Quaternius)
- Quelle: https://quaternius.itch.io/universal-base-characters — Lizenz CC0 (License_Standard.txt im Paket).
- Verwendet: Superhero_Male_FullBody (Körper, Augen, Brauen); Warnweste/Helm in `scripts/build_worker.py` selbst ergänzt; Animationen aus Universal Animation Library (CC0). Ergebnis: `models/worker.glb`.

## Im Spiel verwendete Props (models/prop_*.glb)
Gabelstapler (louis-muir, CC BY), Fass, Kiste, Stromgenerator, Schaltkasten (Poly Haven, CC0) — Lagerecke am Tor, siehe Abschnitte oben.
- LKW im Spiel: MAN TGX V8 (DevPoly3D, CC BY) + Truck Trailer (cmitche1, CC BY), Texturen auf 512 px, ohne Normalmaps (models/prop_truck.glb, prop_trailer.glb).
- Radlader (doty_aecom, CC BY) und Gabelstapler als Fahrzeuge im Spiel: models/prop_loader.glb, prop_forklift.glb.
- Pförtnerhaus im Spiel: „Guard Booth with interior“ (castleonsandYT, CC BY) → models/building_gatehouse.glb.
- Trafohäuser im Spiel: „Transformer Substation“ (Ivan-Kanaev, CC BY) → models/building_substation.glb.
- Geprüft und verworfen: Modern Office Building (Bl4ckGh0st) – Hochhaus, passt nicht zum Bürogebäude; Bürogebäude bleibt prozedural.
- Wasserturm und Bürogebäude: eigene Modelle (Blender/bpy-Skripte `scripts/build_watertower.py`, `scripts/build_office.py`), keine Fremdassets, frei verwendbar. Vier fremde Wassertürme (Sketchfab, CC BY) wurden getestet und verworfen (Western-Stil, zu dunkel).
