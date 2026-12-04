# Eigene 3D-Modelle (GLB) einbinden

Lege `.glb`-Dateien in diesen Ordner und führe `python3 build.py` aus. Sie werden base64-kodiert in `index.html` eingebettet (offline lauffähig) und automatisch verwendet. Ohne Dateien bleibt alles prozedural (Standard).

## Namen
| Datei | Wirkung |
|---|---|
| `prop_*.glb` | Profi-Props, platziert in world1b.js (Lagerecke am Tor) |
| `worker.glb` | Figur für alle Mitarbeiter-Rollen |
| `worker_operator.glb`, `worker_electrician.glb`, `worker_mechanic.glb`, `worker_technologist.glb`, `worker_lab.glb`, `worker_seller.glb`, `worker_lead.glb` | Figur nur für diese Rolle (hat Vorrang vor `worker.glb`) |
| `building_gatehouse.glb`, `building_office.glb`, `building_substation.glb` | ersetzt Pförtnerhaus, Bürogebäude, Trafohäuser (Fußabdruck/Höhe wird automatisch angepasst, Ursprung egal) |

## Anforderungen
- **Texturen müssen in der .glb eingebettet sein** (sonst Ladefehler offline). Externe Texturen einbetten: `python3 tools/embed_glb_textures.py quelle.glb models/ziel.glb`.
- Figuren: aufrecht, Blick nach +Z, beliebige Größe (wird auf 1,8 m normiert), geskinnt oder starr. Animationsclips werden am **Namen** erkannt: `idle`, `walk`/`run`, `work`/`use`/`interact` (Steuern), `inspect`/`look`/`check`, `clean`/`sweep`, `repair`/`hammer`/`attack`, `carry` (Gehen mit Kiste). Fehlt ein Clip, wird `idle`/der erste Clip genommen.
- Leistung: pro Figur ein eigenes Skelett (keine Instanzierung). Bis ca. 40 gleichzeitig; wenige Tausend Dreiecke je Figur, sonst auf dem iPhone zu teuer (nicht gemessen).
- **Lizenz prüfen** (CC0 oder Namensnennung) und in `ASSETS.md` eintragen.

## Stand
Pipeline getestet mit einer geskinnten Testfigur (Laden, Animation, Skalierung auf 1,8 m) und einem Testgebäude (Platzierung). Es liegen **keine** Modelle im Ordner; die Testdateien wurden wieder entfernt, weil sie stilistisch nicht passen.
