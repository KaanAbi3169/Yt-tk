# Changelog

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
