# 📈 Trading-Status

**🟢 Paper Trading (simuliertes Geld)**  
Stand: 12.12.2026 09:54 (Zürich) · KI: ALGORITHM_ONLY · Profil: ECO  
Risikokonfiguration: ⚠️ nicht signiert (nur Paper möglich)

| | CHF |
|---|---:|
| **Portfoliowert** | **1'000.00** |
| Heute | 0.00 |
| Woche | 0.00 |
| Monat | 0.00 |
| Jahr | 0.00 |
| Verfügbar | 1'000.00 |
| Investiert | 0.00 |
| Gebühren | 0.00 |
| KI-Kosten | 0.00 |
| Serverkosten | 0.00 |
| **Gewinn nach allen Kosten** | **0.00** |

![Kapitalentwicklung](equity.svg)

## Offene Positionen
Keine.

## Letzte abgeschlossene Trades
Noch keine.

Trades gesamt: 0 · Trefferquote: – · Max. Drawdown: 0.0%

## Letzte Entscheidungen (warum (nicht) gehandelt wurde)
- Keine Signale – das System wartet (NO_TRADE ist eine gültige Entscheidung).

**Strategien:** trend_sma = REJECTED, momentum_roc = REJECTED, meanrev_rsi = REJECTED, breakout_donchian = REJECTED, voltrend = REJECTED

## Störungen
- Keine offenen Störungen ✅

## Letzter Lauf
- Zeit (UTC): 2026-12-12T08:54:11
- Aktionen: scan: no qualified signals -> NO_TRADE
- Hinweise: –
- neue Tageskerzen: 0

## Erweiterungen & Status
- 0.4.1 (2026-12-01): Erweiterung – Teil 6: Intraday-Analyse 1h/4h
- 0.4.0 (2026-12-01): Erweiterung – Teil 5: Champion-Challenger + Auto-Rollback
- 0.3.3 (2026-12-01): Erweiterung – Teil 4: Cleanup & Audit
- 0.3.2 (2026-12-01): Erweiterung – Teil 3: Dashboard-Transparenz
- Prognose: Fazit (ehrlich): Auch auf Intraday-Bars (1h/4h) schlägt der Forecaster die Klimatologie nicht – kein nachgewiesener Vorhersage-Skill. Kein handelbarer Vorteil.
- Strategie-Kandidaten: Fazit (ehrlich): Kein Kandidat besteht die Gates auf echten Daten nach Kosten. Das ist ein gültiges Ergebnis — die Kandidaten werden nicht aufgenommen und handeln nicht. Die bestehenden 5 Strategien sind ebenfalls REJECTED; nach aktuellen Kraken-Gebühren (0.40/0.80 %) zeigt keine der geprüften Regeln einen belegten Vorteil.

---
## 📱 Steuerung (GitHub-App)
- **Pausieren:** im Branch `trading-state` eine Datei `PAUSE` anlegen ([hier](https://github.com/KaanAbi3169/Yt-tk/new/trading-state)). Löschen = weiter.
- **Notfallstopp:** Datei `STOP` anlegen. Löschen hebt nur einen per Datei ausgelösten Stopp auf.
- **Sofort ausführen / Aktionen:** [Workflow „trading“](https://github.com/KaanAbi3169/Yt-tk/actions/workflows/trading.yml) → *Run workflow* (Aktionen: cycle, pause, resume, emergency-stop, approve-risk, profile-eco/balanced/performance).
- **Einstellungen ändern:** `trading/configs/risk_policy.toml` bearbeiten → danach *approve-risk* ausführen.

_Daten: Kraken Live-Kurse · Herkunft: PAPER · Paper = kein echtes Geld._
