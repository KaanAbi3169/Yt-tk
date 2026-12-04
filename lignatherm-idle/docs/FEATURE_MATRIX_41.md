# Feature-Matrix Kapitel 41 (Industrial Simulation 4.0) – Stand ehrlich

Status: nicht begonnen / teilweise / implementiert / automatisch getestet / visuell getestet / auf Mobilgerät getestet / blockiert / fehlerhaft

| Punkt | Status | Beleg / Hinweis |
|---|---|---|
| 41.2 Zustandsmaschine (Tabelle, Übergangsprüfung, Anfahrbedingungen) | automatisch getestet (Baustein) | `src/sim4.js`, `tests/sim4.js`; **nicht** an Produktion, UI, Animation, Speicherstand angebunden |
| 41.4 OEE (Maschine + Linie aus Engpass) | automatisch getestet (Baustein) | nicht an echte Produktionszähler/UI angebunden |
| 41.17 Störungswahrscheinlichkeit (Hazard, zeitschrittunabhängig) | automatisch getestet (Baustein) | nicht an Verschleiß/Wartung des Spiels angebunden |
| 41.22 E Seeded RNG | automatisch getestet (Baustein) | Spiel nutzt weiter Math.random für Ereignisse |
| 41.22 B Spatial Hash | automatisch getestet (Baustein) | ersetzt noch keine Dekor-/Kollisionsprüfung; kein Profiling-Nachweis für Nutzen |
| 41.22 C EventBus | automatisch getestet (Baustein) | nicht eingebaut |
| 41.20 Management-KI (Priorisierung, Doppelvergabe-/Budget-/Personalschutz) | automatisch getestet (Baustein) | nicht an Spielaktionen angebunden |
| 41.24 Adaptive Grafikqualität (Median, Totband) | automatisch getestet (Baustein) | nicht an Renderer angebunden; Spielzeit bleibt unberührt |
| 41.22 D Dirty Flags | teilweise | `ECO_V`/`ecoTouch()` für `income()`/`quality()` (Audit 40) |
| 41.22 E feste Takte/zentrale Zeit | automatisch getestet | `SIMT`/`advanceClock`, `tests/audit40.js` |
| 41.22 A Web Workers | nicht begonnen | Einzeldatei-Offline-HTML; Nutzen nicht gemessen |
| 41.23 Asset-Streaming | teilweise | Retry/Fallback-Zustände in `models.js`; kein LOD-Streaming |
| 41.3, 41.5–41.16, 41.18, 41.19, 41.21, 41.25–41.27 | nicht begonnen | |
| 41.26 CI | nicht begonnen | Tests laufen lokal (`tests/*.js`) |
| 41.30 Command-Center-Zweige | nicht begonnen | |

Reihenfolge laut 41.31: Phase 1 (Audit-Findings) ist erst teilweise erledigt (P0 ja; P1–P3 offen). Phase 3 beginnt mit der Verdrahtung der Bausteine.
