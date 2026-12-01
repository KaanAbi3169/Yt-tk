# Recherche – Stand 30.11.2026

## Kraken Pro (Spot) – Ergebnisse der zweiten Phase
Quellen: [docs.kraken.com](https://docs.kraken.com/) (REST-Authentifizierung, Rate Limits, AddOrder, cl_ord_id, OHLC), [Kraken-Pro-Gebühren](https://www.kraken.com/pro/fees), [OHLCVT-Downloads](https://support.kraken.com/articles/360047124832), [Time-and-Sales-Downloads](https://support.kraken.com/articles/360047543791).

| Thema | Befund (verifiziert) | Umsetzung |
|---|---|---|
| Authentifizierung | HMAC-SHA512 über URI-Pfad + SHA256(nonce + POST-Daten), Secret base64 | `kraken_signature` – Test gegen **offiziellen Testvektor** der Doku |
| REST-Limits | Call Counter: Starter 15 (−0.33/s), Intermediate/Pro 20; Ledger/Trades kosten 2 | clientseitiger `CallCounter` mit Reserve, Backoff bei `EAPI:Rate limit` |
| Engine-Limits | pro Paar: Starter 60 / Intermediate 125 / Pro 180; Stornos teuer | max. 6 Orders/Minute, 40/Tag (Policy) |
| cl_ord_id | eindeutig **nur unter offenen Orders**; UUID (32 hex) oder ≤ 18 Zeichen | deterministische 32-hex-ID; **Abgleich vor jedem erneuten Senden** |
| Gebühren | **Tier 1: 0.40 % Maker / 0.80 % Taker** (seit 9.7.2026); Tier 2 ab 2.5k USD Volumen 0.30/0.60 | Post-only-Einstieg (Maker), Taker-Ausstieg; Kostenmodell im Backtest identisch |
| AssetPairs `fees` | öffentlich **leer** – reale Gebühren nur via privatem `TradeVolume` | Tier-1-Default, Überschreibung via `fee_rates()` |
| Mindestgrössen | z. B. XBT `ordermin 0.00006`, `costmin 0.5`, Tick 0.1 | `PairInfo.normalize` (konservatives Runden) |
| OHLC REST | max. **720** jüngste Kerzen, letzte Kerze unfertig | nur für Aktualisierung; letzte Kerze verworfen |
| Historie | offizielles OHLCVT-Archiv ~9.5 GB in 5 Teilen | gezieltes Lesen per HTTP-Range: **35 MB** statt 9.5 GB |
| Notfall | `CancelAllOrdersAfter` (Dead Man's Switch), `CancelAll` | `arm_dead_mans_switch`, `cancel_all` |
| Spot-Only | `leverage`, `reduce_only` nur für Margin | werden nie gesendet (Test prüft das) |

### CCXT vs. direkte Integration
| Kriterium | CCXT (MIT, v4.5.x) | Direkt (gewählt) |
|---|---|---|
| Umfang | >100 Börsen, sehr grosse Abhängigkeit | ~15 Endpunkte, nur Standardbibliothek |
| Prüfbarkeit | generische Fehlerabbildung, viel fremder Code | jede Anfrage im eigenen Code, Signatur mit Testvektor geprüft |
| cl_ord_id / Dead Man's Switch | über implizite Raw-Methoden, nicht dokumentiert geprüft | explizit genutzt |
| Mehrere Börsen später | Vorteil | Adapter-Schnittstelle `BrokerClient` bleibt; CCXT kann als weiterer Adapter dazukommen |
**Entscheidung:** direkte Integration für Kraken. CCXT bleibt die bevorzugte Option für weitere Krypto-Börsen. Interactive Brokers (Aktien/ETFs) kommt als eigener `BrokerClient`-Adapter (offizielle TWS/Client-Portal-API).

### Universum (Live-Messung 30.11.2026, `reports/universe_20261130.md`)
Geeignet: XBT/USD (296 Mio. USD/24h, Spread 0.02 bp), ETH/USD, SOL/USD, XRP/USD, ZEC/USD, NEAR/USD, XBT/CHF.
CHF-Paare haben ~50× weniger Volumen und deutlich breitere Spreads (XBT/CHF 4.6 bp). SOL/CHF existiert nicht.
→ Paper-Universum: **XBTUSD, ETHUSD, SOLUSD, XRPUSD**. Buchhaltung in CHF mit Kraken-USDCHF.

### Ergebnis der Strategievalidierung auf echten Daten (2018–2026)
Keine der 5 Strategien besteht alle Gates (`reports/validation_20261130.md`). Gründe: Bei 1.2 % Round-Trip-Kosten (Maker + Taker) verliert Mean Reversion klar. Trend und Breakout erzielen positive Sharpe-Werte, haben aber pro Symbol zu wenige Out-of-Sample-Trades und schlagen Buy & Hold risikobereinigt nicht.
**Empfohlener nächster Forschungsschritt:** Portfolio-Validierung über alle Symbole gepoolt, langsamere Trendmodelle mit wenigen Trades und Volatilitätssteuerung. Agent 06 schlägt sie als Challenger vor; eine Aktivierung erfolgt nur nach bestandenen Gates.

# Recherche Phase 1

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
