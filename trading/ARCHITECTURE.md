# Architektur

## Grundprinzip
**Deterministischer Kern, KI als Berater.** Alles, was Geld bewegt oder schützt (Risiko, Grössen, Orders, Kill Switch,
Abgleich, Buchhaltung), ist normaler Python-Code mit Tests. Sprachmodelle werden ereignisgesteuert für Analyse,
Gegenanalyse, Klassifikation und Entwicklung eingesetzt und können Entscheidungen nur **verschärfen**.

```
                 ┌─────────────── Eigentümer ────────────────┐
                 │ approve-risk (HMAC) · set-mode · Dashboard │
                 └───────────────┬────────────────────────────┘
                                 │ (auditiert)
┌──────────────┐   ┌─────────────▼──────────────┐   ┌──────────────────┐
│ MarketData   │──▶│ Orchestrator (run_cycle)   │──▶│ ExecutionEngine  │──▶ BrokerClient
│ Provider     │   │ 1 Kill Switch / Modus      │   │ idempotent, State│    (Paper | Live*)
│ + Quality    │   │ 2 Abgleich / Broker-Health │   │ Machine, Recon.  │
└──────────────┘   │ 3 Konto + Circuit Breaker  │   └────────┬─────────┘
                   │ 4 Schutz-Ausstiege         │            │
┌──────────────┐   │ 5 Scan → Ranking →         │   ┌────────▼─────────┐
│ Strategien   │──▶│   17-Schritt-Gate          │   │ SQLite (WAL)     │
│ (kausal)     │   └──┬───────────┬─────────────┘   │ Orders, Fills,   │
└──────────────┘      │           │                 │ Decisions, Audit │
              ┌───────▼───┐ ┌─────▼──────────┐      │ (Hash-Kette) ... │
              │RiskEngine │ │Agents (optional│      └────────┬─────────┘
              │ VETO      │ │LLM via Router) │               │
              └───────────┘ └────────────────┘      ┌────────▼─────────┐
                                                    │ Dashboard/Report │
                                                    └──────────────────┘
* Live-Adapter existiert in diesem Build nicht.
```

## Module (`ats/`)
| Ordner | Inhalt | Agent(en) |
|---|---|---|
| `core/` | Typen (Decimal), Uhr (UTC intern, Europe/Zurich Anzeige) | – |
| `market_data/` | Provider-Schnittstelle, Synthetic, CSV, Datenqualität | 02 Scanner |
| `strategies/` | Kausale Indikatoren, Regime, 5 Strategien | 06 Research |
| `backtesting/` | Backtester mit Kosten/Gaps/Teilfills, Walk-Forward, DSR, Monte Carlo, Sensitivität, Stress, Freigabekriterien | 07 Backtesting |
| `agents/` | Technische Analyse, Devil's Advocate, News, Ranking | 03, 05, 08, 09 |
| `orchestrator/` | 17-Schritt-Gate, Handelszyklus | 01 Orchestrator |
| `risk_management/` | Politik + Freigabe, Risk Engine (Veto), Kapitalentwicklung, Modi/Kill Switch | 10 Risk |
| `execution/` | Order-State-Machine, idempotente Ausführung, Rate Limit, Reconciliation | 11 Execution |
| `clients/` | Broker (Paper), Notifications | – |
| `portfolio/` | Buchhaltung aus Fills, Korrelationen | 12 Portfolio |
| `model_router/` | Modellwahl, Eskalation, Budgets, Kostenlog | 18 Cost |
| `security/` | Prompt-Injection-Filter, Redaktion, Secrets | 13 Security |
| `monitoring/` | Heartbeats, Log-Triage, Supervisor (Self-Healing, begrenzt) | 14, 15 |
| `learning/` | Trade-Review, Journal, Knowledge Repo, Champion/Challenger | 17 Learning |
| `reporting/`, `dashboard/` | Kennzahlen, Tagesbericht, CSV, FastAPI-Leitstand | 19 Reporting |
| `database/` | SQLite, Migrationen, Audit-Hash-Kette, Backup | – |

Die geforderte Top-Level-Struktur (`agents/`, `orchestrator/` …) liegt bewusst **unter dem Paket `ats/`**, damit Importe eindeutig
sind und keine Namenskollisionen mit pip-Paketen (`security`, `monitoring`, `clients`) entstehen.

## Betriebsmodi
`RUNNING` (live, gesperrt) · `PAPER_TRADING` (Standard) · `SHADOW_TRADING` (nur Entscheidungen) · `PAUSED` · `SAFE_MODE` · `EMERGENCY_STOP`.
Das System selbst darf nur in sicherere Modi wechseln; zurück nur durch den Eigentümer.

## Zwei Agentenebenen
1. **Laufzeit** (`ats/agents`, `model_router`): in den Handelszyklus eingebettet, optional, budgetiert.
2. **Entwicklung/Analyse** (`.claude/agents/*.md` + `scripts/dev_agents.py` mit Claude Agent SDK): ereignisgesteuert
   (Incident, nächtliche QA, Research), mit Berechtigungsregeln aus `.claude/settings.json`. Der Dauerbetrieb hängt nicht davon ab.

## Datenfluss einer Entscheidung
Signal (Balken t) → Datenqualität → Strategie-Status (validiert?) → Ranking vs. NO_TRADE → Regime → Nettoerwartung nach Kosten
→ Verlustszenarien → Risk Engine (Grösse, Limits, Liquidität, Exposure, Cash, Duplikate) → News → Devil's Advocate → Broker/Handelszeit
→ **APPROVED / REJECTED / WAIT / NO_TRADE** → `decisions` (vollständiges JSON-Protokoll) → bei APPROVED: Limit-Order mit
deterministischer Client-ID am nächsten Zyklus.
