# Autonomes KI-Trading-System (ATS)

Sicherheitsorientiertes, modulares Multi-Agenten-Handelssystem. **Standard: Paper-Trading mit simuliertem Geld.
Live-Trading ist deaktiviert**, bis der Eigentümer die Risikopolitik signiert hat *und* ein getesteter Live-Broker-Adapter existiert.

> Es gibt keine Gewinngarantie. Alle bisherigen Ergebnisse stammen aus **synthetischen Daten** und sagen nichts über reale Märkte aus.
> Aktueller Stand: Alle 5 Strategien haben die Validierung **nicht bestanden** – das System handelt deshalb (korrekt) nicht.

## Schnellstart
```bash
cd trading
bash scripts/install.sh                     # venv, Abhängigkeiten, Tests, Validierung
python -m ats.cli simulate --days 250 --fresh
DASHBOARD_USER=owner DASHBOARD_PASSWORD='ein-langes-passwort' python -m ats.cli dashboard   # http://127.0.0.1:8080
```
24/7-Betrieb: `cp .env.example .env` (ausfüllen) → `docker compose up -d` (Neustarts, Healthcheck, Log-Rotation).

## Was ist drin
- **17-Schritt-Pre-Trade-Gate** mit Entscheidungsprotokoll je Trade (APPROVED / REJECTED / WAIT / NO_TRADE)
- **Risk Engine mit Vetorecht** (deterministisch), signierte Risikopolitik, harte Obergrenzen im Code
- **Idempotente Ausführung**: deterministische Client-Order-IDs, atomare Kapitalreservierung, Order-State-Machine, Abgleich bei UNKNOWN, Crash-Recovery
- **Kill Switch** (Datei + DB), sechs Betriebsmodi, automatische Circuit Breaker
- **Backtesting & Validierung**: Kosten, Spread, Slippage, Teilfills, Gaps, Latenz, Orderausfälle; Walk-Forward, Deflated Sharpe, Monte Carlo, Sensitivität, Stress, Look-Ahead-Test, Benchmark
- **Model Router** (Haiku → Sonnet → Opus → Fable) mit Budgets, Prompt Caching, Kostenlog; KI optional
- **19 Agentendefinitionen** in `.claude/agents/`, Agent-SDK-Skript für Incident/QA/Security/Research
- **Dashboard** (CHF, Europe/Zurich, Dark Mode, mobil), Tagesberichte, CSV-Export
- **Self-Healing** mit begrenzten Versuchen, Eigentümer-Eskalation für kritische Komponenten
- **Fehlerdatenbank** (Knight Capital, Citigroup u. a.) – jede Lehre mit Test

## Dokumente
[ARCHITECTURE](ARCHITECTURE.md) · [RISK_POLICY](RISK_POLICY.md) · [SECURITY](SECURITY.md) · [MODEL_ROUTING](MODEL_ROUTING.md) ·
[RESEARCH](RESEARCH.md) · [KNOWN_ISSUES](KNOWN_ISSUES.md) · [IMPLEMENTATION_PLAN](IMPLEMENTATION_PLAN.md) · [CHANGELOG](CHANGELOG.md) ·
[TRADE_JOURNAL](TRADE_JOURNAL.md) · [Broker-Anbindung](docs/BROKER_INTEGRATION.md)

## Eigentümer-Aktionen
| Aktion | Befehl |
|---|---|
| Risikopolitik genehmigen | `python -m ats.cli approve-risk --owner "Name"` (braucht `OWNER_APPROVAL_KEY`) |
| Notfallstopp | `python -m ats.cli kill --reason "..."` oder Dashboard |
| Modus setzen (Paper/Shadow/Pause) | `python -m ats.cli set-mode PAPER_TRADING --reason "..."` |
| Strategiestatus übersteuern (nur Paper) | `python -m ats.cli set-strategy-status <name> PAPER_EXPERIMENT --reason "..."` |
| Backup + Wiederherstellungstest | `python -m ats.cli backup` |
