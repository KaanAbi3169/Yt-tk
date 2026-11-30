# Changelog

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
