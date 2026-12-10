# Changelog

## Unreleased – Iteration 3 Gate-Änderung (Branch, nicht gemergt)
### Änderung (Eigentümerfreigabe erteilt; QA-Befunde behoben, erneutes Review ausstehend)
- `validate_strategy`: optional `pooled_oos_trades` (oos_trades-Gate zählt gepoolte Trades) und `effective_dsr_prob` (deflated_sharpe-Gate nutzt die korrelationskorrigierte Effektiv-DSR). Beide nur gemeinsam; Mischmodus wird abgelehnt. `effective_dsr_prob` muss endlich und in [0, 1] sein.
- Report: `details` enthält `pooled_mode`, `gate_trades`, `instrument_trades`, `dsr_source`.
- Gepoolter Modus betrifft nur Trade-Zahl und DSR. oos_sharpe, profit_factor, max_drawdown und Benchmark bleiben Einzelinstrument-Werte.
- `pooled_diagnostic`: Effektiv-DSR ohne Clamp; bei effektivem N < 30 ist der Wert NaN (vorher wurde N auf 30 angehoben, was die DSR zu günstig machte).
- Ohne die neuen Parameter bleibt das Verhalten unverändert (Regression gegen b6e67e0 extern geprüft).
- Tests: `tests/test_validation_pooled_gate.py`, `tests/test_pooled_diagnostic.py`.

## 0.4.1 – 2026-12-01 (Erweiterung – Teil 6: Intraday-Analyse 1h/4h)
### Analyse
- **Forecast-Kalibrierung auf Intraday-Bars** (`reports/forecast_calibration_intraday_20261201.md`): der bestehende, QA-geprüfte Forecasting-Code auf echten Kraken-1h- und -4h-Daten (XBTUSD/ETHUSD/SOLUSD), Horizonte 1h–30d, Skill gegen Klimatologie. **Ehrliches Negativergebnis:** auf allen Zeitrahmen/Horizonten **kein** positiver Skill (bestes +0.009 bei XBTUSD 24h = Rauschen). Auch auf kürzeren Zeitfenstern kein nachgewiesener Vorhersage-Vorteil. Kein neuer Code, keine Verdrahtung.

## 0.4.0 – 2026-12-01 (Erweiterung – Teil 5: Champion-Challenger + Auto-Rollback)
### Neu
- **Champion-Challenger-Gerüst** `ats/research/champion_challenger.py` (VORSCHLAG, nicht verdrahtet, Auftrag §7): ein Challenger wird nur befördert, wenn er (a) **dieselben** Promotion-Gates besteht wie die Produktion **und** (b) den Champion beim robusten Score (Deflated-Sharpe-Wahrscheinlichkeit) um eine Marge schlägt; verschlechtert er sich später, erfolgt **automatischer Rollback** zum vorherigen Champion. Harte Regeln: ein Kandidat, der die Gates **nicht** besteht, wird **nie** befördert (Score −∞); das Modul gibt nur eine **Empfehlung** (promote/keep/rollback/flat) + Entscheidungslog aus und ändert **keine** DB/`configs`/`strategies/` und verdrahtet nichts live.
- **Echter End-to-End-Lauf** (XBTUSD, echte Daten, Produktionskosten): kein Kandidat besteht die Gates → **Champion = None → „flat" (kein Handel)**. Beispiel abgesichert: `cand_breakout_fast` hat DSR 0.99, scheitert aber an anderen Gates → Score −∞, wird nie Champion. Tests: `tests/test_champion_challenger.py`.
- QA-Härtung (unabhängiger Review): Rollback misst die Verschlechterung gegen den **Beförderungs-Score** (`baseline_score`), damit auch schleichende Drift erkannt wird; `load()` verwirft einen persistierten Champion ohne bestandene Gates/endlichen Score; `consider` verlangt zusätzlich einen endlichen Score (Defense-in-Depth). 13 Tests.

## 0.3.3 – 2026-12-01 (Erweiterung – Teil 4: Cleanup & Audit)
### Geändert
- **Code-Audit** (`reports/audit_20261201.md`): statische Analyse mit `vulture` (kein toter Code) und `pyflakes`. 7 kleine ungenutzte Importe / f-Strings ohne Platzhalter bereinigt – **alle in nicht-geschützten Dateien** (`cli.py`, `orchestrator/system.py`, `reporting/status_page.py`, `forecasting/*`, `research/*`). `strategies/`, `risk_management/`, `execution/`, `gate.py`, `kraken.py`, `configs/` unberührt. Keine Duplikate/Redundanzen zum Entfernen (die beiden `_STATUS`-Maps sind bewusst je Broker getrennt). Suite bleibt grün.

## 0.3.2 – 2026-12-01 (Erweiterung – Teil 3: Dashboard-Transparenz)
### Neu
- **Erweiterungs-/Status-Block** in `ats/reporting/status_page.py` (nicht geschützt): `expansion_status()` liest aus CHANGELOG + den committeten Reports und zeigt in der iPhone-`STATUS.md` und in `dashboard.json` die **Versionshistorie** (was verbessert/ergänzt/ersetzt/entfernt wurde) sowie den **ehrlichen Prognose- und Strategie-Kandidaten-Status** (aktuell: kein nachgewiesener Skill, 0/5 Kandidaten bestehen). Keine erfundenen Zahlen. Tests: `tests/test_expansion_dashboard.py`.

## 0.3.1 – 2026-12-01 (Erweiterung – Teil 2: Kandidaten-Strategien)
### Neu
- **Kandidaten-Strategien** `ats/research/candidate_strategies.py` (VORSCHLAG, nicht verdrahtet): Pullback-im-Aufwärtstrend, schneller Donchian-Breakout, Volatilitäts-Breakout, Range-Bollinger-Mean-Reversion, Dual-Momentum. Gleicher Vertrag wie `ats/strategies/library.Strategy`, look-ahead-sicher.
- **Validierungs-Harness** `ats/research/validate_candidates.py`: registriert die Kandidaten nur im Speicher in die Library-Registry und nutzt die **echte** Pipeline (`validate_strategy`) mit den **Produktionskosten** (`cli._bt_config`) und denselben Promotion-Gates. Keine Datei-/DB-/Config-Änderung, nichts in Live/Paper verdrahtet. `ats/strategies/` bleibt unberührt (schreibgeschützt).
- **Report auf echten Daten** `reports/candidate_strategies_20261201.md`: **ehrliches Negativergebnis** – **kein** Kandidat besteht die Gates auf XBTUSD/ETHUSD/SOLUSD/XRPUSD (durchgängig `deflated_sharpe` und `beats_benchmark_risk_adj` nicht bestanden). Nach Kraken-Gebühren (0.40/0.80 %) kein belegter Vorteil → keine Aufnahme, kein Handel. Tests: `tests/test_candidate_strategies.py` (Contract + Look-ahead via echtem `lookahead_check`).

## 0.3.0 – 2026-12-01 (Erweiterung – Teil 1: Predictive Forecasting)
### Neu
- **Forecasting-Modul** `ats/forecasting/` (additiv, nicht verdrahtet, rein klassische Statistik – keine LLM-Aufrufe, kein neuer Netzzugriff):
  - Probabilistische Szenarien bull/side/bear mit Eintrittswahrscheinlichkeiten, Kursbereichen (p10/p50/p90), Forecast-Volatilität (EWMA×√h), statistischen Entry-/Exit-Bändern, Invalidierungslevel, Unsicherheitsmass und Stichprobengrösse; look-ahead-sicher. `is_reliable()` filtert schwache Prognosen.
  - **Kalibrierung**: Walk-Forward-Auswertung (Brier, ECE, Trefferquote, Basisraten) mit **Brier-Skill-Score gegen die Klimatologie** (Basisraten-Modell) als ehrlichem Massstab – das gleichverteilte 1/3-Modell ist auf unausgewogenen Märkten trivial und beweist nichts. `Recalibrator` lernt eine Nachkalibrierung aus realen Ergebnissen. Keine Prognose gilt als sichere Tatsache.
- **Report auf echten Kraken-Daten** `reports/forecast_calibration_20261201.md`: **ehrliches Negativergebnis** – der Forecaster schlägt die Klimatologie auf XBTUSD/ETHUSD/SOLUSD und allen Horizonten (1d–30d) **nicht** (Skill-Score ≤ 0, Ausnahme SOL 7d +0.009 = Rauschen). Es gibt **keinen nachgewiesenen Vorhersage-Skill**; das Modul bleibt solide, kalibrierte Infrastruktur, wird aber **nicht** zur Trade-Auslösung verdrahtet. Kein Gewinnversprechen.
- Zusätzlich: `tests/test_forecasting.py`. Keine bestehende Datei geändert; Sicherheitsbereiche unberührt.

## 0.2.1 – 2026-11-30 (zweite unabhängige Prüfung)
- 12 Befunde behoben (KNOWN_ISSUES R11–R22): u. a. mehrdeutige Kraken-Antworten führen immer zu UNKNOWN + Abgleich statt REJECTED, kein Neusenden vor Ablauf der Order-Deadline, Live-Fills mit Altname/USD/FX, kein doppelter Abzug von `hold_trade`, Cash in CHF + USD, sichere Wiederherstellung, Cache-Schreibkosten, realistischeres Walk-Forward, Signaturschlüssel und private API nur im Terminal.
- Realistischerer Kraken-Simulator in den Tests (USD-Paar, Paar-Schlüssel, verzögerte Sichtbarkeit, 502, Rate-Limit, hold_trade). Jeder neue Test schlägt auf dem alten Code fehl.
- Validierung neu gerechnet: weiterhin keine Strategie freigegeben, Kennzahlen jetzt konsistent.

## 0.2.0 – 2026-11-30 (Kraken, echte Daten, Betrieb)
### Neu
- **Kraken-Spot-Adapter** (direkt, offizielle Doku): Signatur (offizieller Testvektor), Call-Counter, Fehlerabbildung, Ordervalidierung, cl_ord_id, Dead Man's Switch, Kontostand/Positionen/Fills/Gebühren; private API standardmässig aus.
- **Echte Marktdaten**: offizielles OHLCVT-Archiv (HTTP-Range, 35 MB statt 9.5 GB) + REST-Ergänzung, Kerzen auf Schlusszeit, Qualitätsbericht, Universumsauswahl.
- **Paper Trading auf Live-Kraken-Kursen** (`run`) und historisches Replay (`simulate`); Paper-Broker mit Maker/Taker, Post-only, Kraken-Präzision, CHF-Buchhaltung via USDCHF.
- **Paper-Risikopolitik** des Eigentümers (1'000 CHF, 0.5 %/Trade, 1.5 %/Tag, 3 %/Woche, 8 % DD, 10 %/Position, 20 % Reserve, max. 3 Positionen, `live_capital = 0`).
- **Model Router**: ALGORITHM_ONLY (Standard) / AI_ASSISTED, ECO (Standard) / BALANCED / PERFORMANCE, Budgetfreigabe, Ergebnis-Cache, Kontextkompression, Token-/Aufruflimits, Rate-Limit-Abkühlung, Selbstauswertung, Refusal-Fallback.
- **Steuern**: Doku Kanton Schwyz/ESTV, Steuerexport in CHF, KS-36-Indikatoren, optionaler Umsatzwächter.
- **Dashboard**: KI & Agenten, Freigaben, Einstellungen (Risiko/Betrieb), Einrichtungsassistent, Diagnose, Steuerexport, Serverkosten.
- **Betrieb**: `doctor`, `setup`, `init-db`, `health`, `restore`; Skripte für Linux/macOS/Windows (Install/Start/Stop/Backup/Restore); rotierende Logs; Docker-Härtung; CI mit Docker- und Windows-Job.
### Behoben
- KNOWN_ISSUES B5–B9 (u. a. ganzzahlige Krypto-Stückzahlen im Backtest, ISO-Zeitstempel, Paper-Zustand nach Neustart).

## 0.1.1 – 2026-11-30
### Sicherheitskorrekturen nach unabhängigem Review (KNOWN_ISSUES R1–R10)
- Stop-Loss-Ausstiege werden nicht mehr durch hängende, ruhende oder abgelehnte Orders blockiert; Schutz-Ausstiege laufen in jedem Modus.
- Verwaiste NEW/SUBMITTING/UNKNOWN-Orders werden geschlossen und gemeldet; Rate Limit vor dem Anlegen der Order.
- Unerwartete Fehler im Zyklus werden eingedämmt (Incident + SAFE_MODE) statt den Zyklus abzubrechen.
- Kill Switch unmittelbar vor jeder Einstiegsorder; Freigabe der Risikopolitik wird jeden Zyklus geprüft.
- Offene Einstiegsorders zählen zu Positions- und Exposure-Limits; fehlender Stop wird wiederhergestellt oder eskaliert.
- 11 Regressionstests (`tests/test_review_findings.py`), jeweils auf dem alten Code rot, auf dem neuen grün.

## 0.1.0 – 2026-11-30
### Neu
- Deterministischer Handelskern: Decimal-Buchhaltung, signierte Risikopolitik (HMAC, Hash-gebunden), Risk Engine mit Veto, Kill Switch, 6 Betriebsmodi.
- Idempotente Execution Engine mit Order-State-Machine, atomarer Kapitalreservierung, UNKNOWN-Abgleich, Rate Limit, Crash-Recovery; Paper-Broker mit Fehlerinjektion.
- 17-Schritt-Pre-Trade-Gate mit vollständigem Entscheidungsprotokoll.
- 5 kausale Strategien, Regime-Erkennung; Backtester mit Kosten/Gaps/Teilfills; Walk-Forward, Deflated Sharpe, Monte Carlo, Sensitivität, Stress, Look-Ahead-Prüfung, objektive Freigabekriterien.
- Model Router (Haiku 5.5 / Sonnet 5.5 / Opus 5.5 / Fable 5.2) mit Budgets, Caching, Eskalation, Kostenlog.
- Runtime-Agenten (Devil's Advocate, News mit Injection-Schutz, Ranking), 19 Claude-Code-Agentendefinitionen, Agent-SDK-Skript.
- FastAPI-Dashboard (CHF, Europe/Zurich, Dark Mode, mobil, Auth + CSRF), Tagesbericht, CSV-Export.
- Supervisor (Self-Healing mit Limits), Heartbeats, Audit-Hash-Kette, Backup mit Wiederherstellungstest.
- Docker Compose, CI-Workflow (`.github/workflows/trading-ci.yml`), Installations-/Startskripte.

### Behoben (durch Tests gefunden, siehe KNOWN_ISSUES B1–B4)
- Teil-Fills mit gleichem Zeitstempel/Preis wurden dedupliziert → jetzt eindeutige `exec_id`.
- Supervisor startete nach Eskalation neu → keine weiteren Auto-Versuche nach `ESCALATED`.
- R:R-Regel für Strategien ohne Kursziel → `min_expectancy_r`.
- Paper-Broker akzeptierte ungedeckte Verkaufsorders → Ablehnung beim Einreichen.

### Bekannt
- Docker-Image nicht gebaut (kein Docker-Daemon in der Entwicklungsumgebung).
- Keine echten Marktdaten/Broker getestet. Siehe KNOWN_ISSUES Teil B.
