# Lignatherm Werk-Simulation – Spezifikation (verbindlich für alle Module)

Spielidee: Aufbau- und Simulationsspiel (Vorbilder: Factorio-Logik, Production-Line-/Software-Inc-Management, Two Point-Optik). Der Spieler baut das Holzfaser-Dämmplattenwerk (Trockenverfahren) selbst auf einem Raster, verbindet Anlagen mit Bändern/Rohren, stellt Personal ein und weist es zu, fährt die Anlage aus der **Leitwarte** an (Sollwerte, Anfahrketten, Alarme), prüft Chargen im **Labor** und beliefert Kunden.
Technik: Three.js r128 (vendor/), ein einziges offlines `index.html`, iPhone-tauglich, reine Logik in `src/sim.js` (global `Sim`, auch `module.exports`), Darstellung getrennt. Deutsche Oberfläche.

## Raster
1 Zelle = 2 m. Baugrund 48 × 36 Zellen (x: 0..47 nach Osten, z: 0..35 nach Süden, Vorderseite/Straße bei z=35). Rotation `rot` 0..3 (je 90°, im Uhrzeigersinn). Maschinen belegen `w × d` Zellen (bei rot 1/3 vertauscht), Ankerzelle = linke obere Zelle (`gx,gz`).

## Stoffe (ganzzahlige Einheiten, 1 Einheit ≈ 100 kg bzw. 1 Platte/Paket)
`fuel` Brennstoffholz · `chips` Hackschnitzel · `fiber` Nassfaser (Refiner-Ausgang) · `dry` Trockenfaser · `glued` beleimte Faser · `mat` Fasermatte · `raw` Rohplatte (gepresst) · `cut` abgelängte Platte · `board` profilierte Platte · `pack` verpackte Palette.
Dampf (`steam`) und Strom sind keine Stücke, sondern Netzgrößen (siehe Sim).

## Maschinentypen (`Sim.TYPES[type]`)
Felder: `name, w, d, cost (Cent), power (kW), steam (t/h Bedarf), staff (nötige Bediener), cycle (s je Zyklus), in {stoff:menge}, out {stoff:menge}, cap (Pufferplätze je Stoff), ports [{kind,dx,dz,side,dir:'in'|'out'}], needsControl (bool), wear (Verschleiß/h)`.

| type | Name | Ein → Aus | Besonderes |
|---|---|---|---|
| `fuel_in` | Brennstoff-Annahme | (LKW-Lieferung) → fuel | Lieferverträge kosten Geld je Einheit |
| `chip_in` | Hackschnitzel-Annahme | (LKW-Lieferung) → chips | Walzensieb inklusive |
| `silo` | Silo | chips → chips | Puffer 60 |
| `boiler` | Energieanlage | fuel → Dampf (t/h) + Strom-Teilbedarf | Dampfleistung 8 t/h je Kessel, braucht Brennstoff, 1 Bediener |
| `refiner` | Refiner (Vordämpfer, Kocher, Mühle) | chips + Dampf → fiber | braucht Dampf, Leitwarte, 1 Bediener |
| `dryer` | Rohrstromtrockner | fiber + Dampf → dry | Restfeuchte-Sollwert |
| `glue` | Beleimung (EVOjet) | dry → glued | Leimanteil-Sollwert, Leimverbrauch kostet Geld |
| `former` | Formstation + Vorpresse | glued → mat | Flächengewicht-Sollwert |
| `press` | Hauptpresse | mat + Dampf → raw | Druck/Temperatur-Sollwerte, größter Verbraucher |
| `saw` | Säge (Länge) | raw → cut | |
| `profiler` | Profilierung | cut → board | Nut&Feder |
| `packer` | Verpackung/Palettierer | board → pack | |
| `warehouse` | Fertigwarenlager | pack → (Lager) | Kapazität 200, Verladung an Kunden |
| `filter` | Gewebefilter | – | Staub-/Filterstand, ohne Filter Umweltstrafe |
| `lab` | Labor | – | Laborant prüft Chargen |
| `control` | Leitwarte | – | Voraussetzung für Start/Sollwerte der Hauptanlagen |
| `canteen` | Sozialgebäude | – | Moral +, Ausfälle − |

## Verbindungen (`Sim.LINKS`)
Arten: `belt` (Hackschnitzel/Brennstoff/Fasermatte, Band), `pipe` (pneumatische Faserleitung, Blowline), `steam` (Dampfrohr), `plate` (Rollenbahn für Platten/Pakete). Ein Link verbindet einen Ausgangsport mit einem Eingangsport über einen Zellenpfad (4-Nachbarschaft, nicht durch Gebäude). Kosten je Zelle. Stücke laufen mit Geschwindigkeit `v` (Zellen/s) über den Pfad; Kapazität = Zellenanzahl × 2. Dampfnetz: alle über `steam`-Links zusammenhängenden Maschinen bilden ein Netz; Angebot (Kessel × Betriebszustand) wird auf Verbraucher verteilt, Mangel senkt deren Tempo anteilig.

## Zustand `S` (JSON-serialisierbar, siehe `src/sim.js`)
`S.t` Spielzeit s · `S.money` Cent (nur über `earn/spend`) · `S.machines[]`, `S.links[]`, `S.staff[]`, `S.batches[]`, `S.orders[]`, `S.alarms[]`, `S.stats`, `S.ev[]` (Ereignisse für Darstellung, wird je Bild geleert), `S.ctl` (Leitwarten-Zustand).
Maschine: `{id,type,gx,gz,rot,state:'off'|'starting'|'run'|'starved'|'blocked'|'fault'|'nosteam'|'nostaff', startT, prog, buf:{stoff:n}, out:{stoff:n}, sp:{...Sollwerte}, wear 0..1, faultT, staff:[staffId], q:{} laufende Qualitätswerte}`.
Personal: `{id,name,role:'operator'|'mech'|'lab'|'driver',skill 1..3,wage (Cent/Tag),mood 0..1,assigned:machineId|null,x,z (Zellkoordinaten, für Laufanimation), task}`.
Charge: `{id, t, q (0..100 Qualität), tested:false|true, ok, lot (Plattenzahl)}`.
Auftrag: `{id, qty, price (Cent/Stück), due (s), minQ}`.

## API (`Sim`)
`newGame(seed)`, `step(S)` (fester Schritt `DT=0.1`), `advance(S,sekunden)`,
`place(S,type,gx,gz,rot)`→`{ok,id}|{ok:false,why}`, `remove(S,id)` (50 % Erstattung), `rotate`, `connect(S,kind,path,fromId,toId)`, `disconnect(S,linkId)`,
`command(S,id,'start'|'stop'|'reset')` (Start nur mit Leitwarte + Besetzung, Anfahrzeit je Typ), `setSp(S,id,key,val)` (innerhalb Grenzen `TYPES[t].spLimits`),
`hire(S,role)`, `fire(S,staffId)`, `assign(S,staffId,machineId|null)`,
`acceptOrder(S,id)`, `labTest(S,batchId)` (Labor + Laborant),
`audit(S)`→`[]` oder Fehlerliste (Geld- und Stoffbilanz, Zellen ohne Überlappung, Links gültig), `serialize/deserialize` (Prüfsumme + Schema).
Preise/Parameter: START_MONEY 2.000.000 €, Lieferung Hackschnitzel 12 €/Einheit, Brennstoff 6 €/Einheit, Plattenpreis ~ 90 €/Stück, Strom 0,18 €/kWh.

## Dateien/Verantwortung
- `src/sim.js` Kern (Lead). `tests/sim.test.js` Kerntests + Fuzz.
- `src/world.js` 3D-Welt, Raster, Bau-Modus, Maschinenmodelle, Förderbild, Mitarbeiter-Figuren, Kamera (Agent „Welt“).
- `src/hmi.js` Leitwarte (HMI-Schaltbilder im ProGuide-Stil als Canvas), Alarmliste, Sollwerte, Labor-Ansicht, Personal-/Auftragslisten (Agent „Leitwarte“).
- `src/ui.js`, `src/template.html`, `src/style.css`, `build.js` Zusammenbau (Lead).
- `models/*.glb` + `tools/blender/` einzelne Maschinen (Agent „Modelle“, Konvention wie v2: Front −Y, Ursprung Bodenmitte, 1 Einheit = 1 m, Maschine w×d Zellen = 2w×2d m).
