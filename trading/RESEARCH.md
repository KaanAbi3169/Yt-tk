# Recherche (Phase 1) – Stand 30.11.2026

Ziel: bewährte Lösungen übernehmen, wo sie nachweislich besser sind; Abhängigkeiten minimal halten.

## Bestehende Systeme

| Projekt | Lizenz | Stärken | Gründe gegen direkte Übernahme | Übernommene Ideen |
|---|---|---|---|---|
| **Freqtrade** | GPL-3.0 ([Quelle](https://summary.ecosyste.ms/projects/357309)) | Reifer Krypto-Bot, Dry-Run, Hyperopt, Order-Reconciliation (Release 2024.5) | GPL-Copyleft, krypto-zentriert, Hyperopt fördert Overfitting | Dry-Run-Konzept (Paper/Shadow), Reconciliation auf Exchange-Seite |
| **QuantConnect LEAN** | Apache-2.0 | Professionelle Event-Engine, Multi-Asset, Brokerage-Modelle | C#/.NET, schwergewichtig für einen Einzelknoten | Fill-/Fee-/Slippage-Modelle als austauschbare Komponenten |
| **Backtrader** | GPL-3.0 | Einfach, viele Beispiele | Seit Jahren kaum gepflegt | – |
| **VectorBT** | Open-Source-Version mit Commons-Clause-Einschränkung | Sehr schnelle vektorisierte Backtests | Lizenzeinschränkung, keine Ausführungsrealistik (Teilfills, Gaps) | Vektorisierte Signalgenerierung |
| **CCXT** | MIT | Einheitliche API für >100 Krypto-Börsen | Krypto standardmässig deaktiviert (Policy `crypto = 0.00`) | Adapter-Muster für `BrokerClient` / `MarketDataProvider` |

**Entscheidung:** Eigener schlanker Kern (≈2'500 Zeilen) statt Framework-Übernahme, weil (a) die Sicherheits-Gates
(17-Schritt-Gate, signierte Risikopolitik, Kill Switch) tief in den Ablauf eingreifen, (b) GPL-Lizenzen vermieden werden,
(c) nur pandas/numpy/FastAPI/anthropic als Laufzeitabhängigkeiten nötig sind. Broker-/Exchange-Adapter sollen später
die offiziellen SDKs bzw. CCXT (MIT) nutzen.

## Broker & Order-Idempotenz
- Alpaca dokumentiert `client_order_id` und eine Abfrage per Client-ID (`GET /v2/orders:by_client_order_id`) –
  genau das Muster der `ExecutionEngine` ([Doku](https://docs.alpaca.markets/us/docs/working-with-orders)).
  Ob der REST-Endpunkt Duplikate *garantiert* ablehnt, ist dort nicht eindeutig belegt ⇒ wir verlassen uns **nicht** darauf,
  sondern gleichen vor jedem erneuten Senden ab.
- Für einen Schweizer Eigentümer kommen u. a. Interactive Brokers (TWS/Client Portal API) oder Swissquote in Frage;
  Auswahl erfordert Prüfung von API-Rechten (Trading ohne Auszahlung), Gebühren, Steuerreporting – **Eigentümerentscheid**.

## Dokumentierte Ausfälle
Siehe `KNOWN_ISSUES.md` (Knight Capital 2012, Citigroup 2022, Timeout-Doppelorders, Look-Ahead, Overfitting, Gaps,
Prompt Injection …) – jede Lehre ist einem automatisierten Test zugeordnet.

## Wissenschaftliche Grundlagen (Auswahl)
- Bailey, D. & López de Prado, M. (2014): *The Deflated Sharpe Ratio* – Korrektur für Mehrfachtests (umgesetzt in `deflated_sharpe_prob`).
- López de Prado, M. (2018): *Advances in Financial Machine Learning* – Walk-Forward, Leakage, Backtest-Overfitting.
- Moskowitz, Ooi, Pedersen (2012): *Time Series Momentum* – Grundlage Trend/Momentum-Strategien.
- Connors-Typ Kurzfrist-Mean-Reversion (RSI(2–3) über SMA200) – als Hypothese, nicht als Beleg.

## Claude-Plattform (Model Router)
Modell-IDs und Preise aus der aktuellen Anthropic-Modelltabelle (Stand 3.11.2026): Haiku 5.5 (`claude-haiku-5-5`, 0.10/0.50 USD pro Mio. Token),
Sonnet 5.5 (`claude-sonnet-5-5`, 2/10), Opus 5.5 (`claude-opus-5-5`, 4/20), Fable 5.2 (`claude-fable-5-2`, 8/40).
Zur Laufzeit prüft `ModelRouter.discover()` per Models-API, welche IDs das Konto tatsächlich nutzen darf. Details: `MODEL_ROUTING.md`.

## Technologieentscheidungen (§6)
| Technologie | Entscheidung | Begründung |
|---|---|---|
| Python 3.13, pandas, numpy | ✅ | Standard für Quant, vorhanden |
| FastAPI + Vanilla-JS-Dashboard | ✅ | Kein Build-Schritt, keine CDN-Abhängigkeit, CSP möglich |
| SQLite (WAL) | ✅ | Einzelknoten, transaktional, Backup-API; PostgreSQL bei Bedarf |
| Redis, Prometheus/Grafana, React/Next.js | ❌ (vorerst) | Kein nachgewiesener Bedarf – Overengineering vermeiden |
| WebSockets | ❌ (Polling 15 s) | Tagesbalken-Strategien brauchen keine Push-Latenz |
| scikit-learn / ML | ❌ (vorerst) | Erst wenn regelbasierte Baseline validiert ist; ML erhöht Overfitting-Risiko |
| Docker Compose, GitHub Actions, pytest, Playwright | ✅ | Neustarts, CI, Tests, Dashboard-Sichtprüfung |
| Claude Agent SDK | ✅ für Entwicklungs-/Analyseagenten (`scripts/dev_agents.py`) | Handelsbetrieb läuft ohne KI weiter |
