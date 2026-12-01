# Abnahmeübersicht (Stand 30.11.2026)

Legende
- ✅ **IMPLEMENTIERT UND GETESTET**: real ausgeführt (automatisierter Test oder echter Lauf)
- 🧪 **SIMULIERT GETESTET**: getestet gegen eine dokumentierte Simulation bzw. einen Fake, **nicht** gegen das echte System
- 🟡 **IMPLEMENTIERT, ABER NICHT GETESTET**: Code vorhanden, hier nicht ausführbar
- ❌ **FEHLGESCHLAGEN**: getestet, erfüllt das Ziel nicht
- ⏳ **NOCH OFFEN**
- 🔑 **BENÖTIGT BENUTZERFREIGABE**

Testlauf 30.11.2026: `python -m pytest -rs` → **131 bestanden, 0 übersprungen, 0 fehlgeschlagen** (Linux, Python 3.13, mit Netzzugang zu Kraken; enthält echte Kraken-API-Aufrufe und Tests auf echter Kraken-Historie).

## Broker & Marktdaten
| Funktion | Status | Nachweis |
|---|---|---|
| Kraken öffentliche API (Paare, Ticker, OHLC, Systemstatus, Serverzeit) | ✅ | `test_live_public_pairs_ticker_ohlc` (echte Aufrufe) |
| Kraken-Signatur HMAC-SHA512 | ✅ | offizieller Testvektor aus der Kraken-Doku |
| Ordervalidierung (ordermin, costmin, Tick, Lot, Paarstatus) | ✅ | `test_normalize_rounds_conservatively_and_enforces_minimums` |
| REST-Call-Counter, Fehlerabbildung, sichere Wiederholung öffentlicher Aufrufe | ✅ | `test_call_counter_*`, `test_error_mapping_and_public_retry` |
| Private API standardmässig gesperrt | ✅ | `test_private_api_disabled_by_default` |
| Orders, Fills, Kontostand, Positionen, Storno, cl_ord_id, Timeout/5xx→Abgleich, keine Doppelorder vor Deadline, USD/FX-Buchung, hold_trade | 🧪 | `FakeKraken` + `RealisticFakeKraken` (dokumentiert), **kein echtes Konto** |
| Gebührenabfrage `TradeVolume`, Dead Man's Switch, `validate=true` | 🟡 | Code vorhanden, braucht API-Schlüssel |
| Live-Handel über Kraken | 🔑 | gesperrt: `live_capital = 0`, Policy unsigniert, private API aus |
| Offizielles OHLCVT-Archiv (HTTP-Range, Cache, Manifest mit SHA-256) | ✅ | echter Download 35 MB, 8 Paare × 3 Intervalle |
| REST-Ergänzung ohne Lücke, Kerzen auf Schlusszeit (kein Look-Ahead) | ✅ | Lauf + `test_bars_never_include_unfinished_candle` |
| Datenqualitätsbericht, Universumsauswahl (Live-Daten) | ✅ | `reports/data_quality_*.md`, `reports/universe_*.md` |
| Interactive Brokers | ⏳ | Schnittstelle `BrokerClient` vorbereitet |

## Handel, Risiko, Ausführung
| Funktion | Status | Nachweis |
|---|---|---|
| Paper-Risikopolitik des Eigentümers (1'000 CHF usw.) | ✅ | `test_owner_policy_values_are_applied` |
| Risk Engine, Circuit Breaker, Kill Switch, Betriebsmodi | ✅ | `tests/test_risk.py`, `tests/test_system.py` |
| Idempotente Ausführung, Abgleich, Teilfills, Neustart ohne Duplikate | ✅ | `tests/test_execution.py`, `tests/test_review_findings.py` |
| Paper Trading auf echter Kraken-Historie (CHF-Buchhaltung, Gebühren, Limits) | ✅ | `test_paper_pipeline_on_real_kraken_history` |
| Paper Trading auf **Live**-Kraken-Kursen (Dienst) | ✅ | echter Lauf `run`, E2E-Test |
| Paper-Zustand nach Neustart | ✅ | `test_restart_restores_paper_state_without_mismatch` |
| Strategievalidierung auf echten Daten | ❌ | keine Strategie besteht die Gates (`reports/validation_20261130.md`) – **erwartetes, ehrliches Ergebnis** |
| Shadow/Paper-Phase mit validierter Strategie (≥ 20/60 Tage) | ⏳ | setzt eine bestandene Validierung voraus |

## KI & Model Router
| Funktion | Status | Nachweis |
|---|---|---|
| ALGORITHM_ONLY (Standard, keine API-Aufrufe) | ✅ | `test_algorithm_only_is_default_and_never_calls` |
| ECO/BALANCED/PERFORMANCE, Untergrenzen, Cache, Kompression, Budgets, Schleifenschutz, Rate-Limit, Selbstauswertung | 🧪 | Fake-Client-Tests in `tests/test_platform.py` |
| Echte Anthropic-API-Aufrufe | 🟡 | kein API-Schlüssel vorhanden |
| AI_ASSISTED / Budget | 🔑 | deine Budgetfreigabe |

## Dashboard, Steuern, Betrieb
| Funktion | Status | Nachweis |
|---|---|---|
| Dashboard (10 Bereiche, Auth, CSRF, Einstellungen, Assistent, Diagnose) | ✅ | API-Tests + Browser-Sichtprüfung Desktop/Mobil, keine JS-Fehler |
| Secrets nie sichtbar, `.env` 600 | ✅ | `test_dashboard_settings_edit_validates_and_never_exposes_secrets` |
| Steuerexport CHF, KS-36-Indikatoren, Umsatzwächter | ✅ | `tests/test_tax.py` |
| Steuerliche Einstufung | 🔑 | Fachperson / Steuerverwaltung Schwyz |
| Installation A Linux (frische Kopie → Start → Bedienung → Backup → Restore → Stopp) | ✅ | E2E-Lauf 30.11.2026 |
| Installation A macOS | 🟡 | gleiche Bash-Skripte, nicht auf macOS ausgeführt |
| Installation A Windows | 🟡 | CI-Job `windows`, hier kein PowerShell |
| Variante B Docker: statische Prüfung | ✅ | `docker compose config`, `tests/test_deploy.py` |
| Variante B Docker: Build & Integration | 🟡 | CI-Job `docker`, hier kein Docker-Daemon |
| **iPhone-/Cloud-Betrieb**: einmaliger Zyklus mit Live-Kursen, STATUS.md + Kapitalkurve, PAUSE/STOP-Dateien, Aktionen (pause/resume/emergency-stop/approve-risk/Profile) | ✅ | `tests/test_cloud.py` (echte Kraken-Kurse) |
| Zustands-Branch: Zustand bleibt über Läufe erhalten, genau 1 Commit | ✅ | lokale Nachstellung des Workflow-Ablaufs mit Test-Remote (3 Läufe) |
| Workflow `trading.yml` auf GitHub (Zeitplan, Run-workflow-Knopf, Tickets/Push) | 🔑 / 🟡 | YAML geprüft; braucht deine Zustimmung, um auf den Standard-Branch zu kommen; erster echter Lauf danach |
| Unabhängige Prüfung (2 Runden) | ✅ | Runde 1: 10 Befunde (R1–R10), Runde 2: 12 Befunde (R11–R22) – alle behoben, je ein Regressionstest, der auf dem alten Code fehlschlägt |

## Verbleibende manuelle Schritte – nur iPhone (siehe IPHONE.md)
1. Zustimmen, dass Claude `trading.yml` auf den Standard-Branch legt.
2. Secret `OWNER_APPROVAL_KEY` in GitHub anlegen (Safari → Settings → Secrets → Actions).
3. Repository in der GitHub-App beobachten (Push bei Notfällen) und einmal *Run workflow* → `validate`.
4. Später: Risikowerte prüfen und mit *Run workflow* → `approve-risk` signieren. Für Live: Repository auf privat stellen.

## Verbleibende manuelle Schritte mit eigenem Rechner (alternativ)
1. **Dashboard-Zugang & Signaturschlüssel:** `bash scripts/install.sh` führt den Assistenten aus (oder später `python -m ats.cli setup`).
2. **Paper Trading starten:** `bash scripts/start.sh` – läuft ohne Zugangsdaten und ohne KI-Kosten. Es wird erst gehandelt, wenn eine Strategie die Validierung besteht.
3. **Risikowerte prüfen und signieren**, wenn du zufrieden bist: Dashboard → Einstellungen, dann `python -m ats.cli approve-risk --owner "Dein Name"`.
4. *Optional* **KI nutzen:** Anthropic-Schlüssel im Dashboard (Einrichtung) eintragen, Budget freigeben (KI & Agenten), auf AI_ASSISTED umschalten.
5. **Steuerliche Einstufung** mit einer Fachperson / der Steuerverwaltung Schwyz klären (Fragen in `docs/STEUERN_REGULATORIK.md`, Abschnitt 5) und die Kraken-Nutzungsbedingungen für API-Handel prüfen.
6. **Erst für Live-Handel**, nach bestandener Validierung und mindestens 20 Tagen Shadow sowie 60 Tagen Paper: Kraken-Schlüssel **ohne Auszahlungsrecht** anlegen (Terminal: `setup`), `live_capital` setzen und signieren, `KRAKEN_PRIVATE_ENABLED=true` im Terminal setzen, USD-Guthaben bei Kraken bereitstellen (das System wechselt kein Geld). Die Live-Verdrahtung der Engine braucht dann noch einen letzten, von dir freigegebenen Code-Schritt (siehe `docs/BROKER_INTEGRATION.md`).
