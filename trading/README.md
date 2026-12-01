# Autonomes KI-Trading-System (ATS)

Sicherheitsorientiertes, modulares Handelssystem für **Kraken Spot** (BTC, ETH, SOL, XRP gegen USD; Buchhaltung in CHF).
**Standard: Paper Trading mit simuliertem Geld auf Live-Kraken-Kursen, ohne kostenpflichtige KI (ALGORITHM_ONLY, ECO).**
Live-Trading ist technisch gesperrt (`live_capital = 0`, keine signierte Risikopolitik, private API aus).

> Keine Gewinngarantie. Auf echten Kraken-Daten 2018–2026 hat mit den aktuellen Gebühren (0.40 % Maker / 0.80 % Taker) **keine** der fünf Strategien die Validierung bestanden – das System handelt deshalb derzeit korrekt **nicht**.

## Nur iPhone? → [IPHONE.md](IPHONE.md)
Das System läuft stündlich in der Cloud (GitHub Actions), ohne PC und ohne Claude-Kosten. Status, Pause, Notfallstopp und Freigaben steuerst du über die GitHub-App.

## Schnellstart mit eigenem Rechner (optional)
```bash
cd trading
bash scripts/install.sh      # Windows: powershell -ExecutionPolicy Bypass -File scripts\install.ps1
bash scripts/start.sh        # Dashboard: http://127.0.0.1:8080
bash scripts/stop.sh
```
Details, Docker-Variante und alle Werkzeuge: **[INSTALL.md](INSTALL.md)**. Testabdeckung und Abnahmestatus: **[ACCEPTANCE.md](ACCEPTANCE.md)**.

## Was drin ist
- **Kraken-Adapter** (offizielle REST-API): Signatur gegen den offiziellen Testvektor geprüft, Rate Limits, Mindestgrössen/Preisraster, cl_ord_id, Abgleich statt Doppelorder, Dead Man's Switch.
- **Echte Marktdaten**: offizielles Kraken-Archiv + REST, lokal gecacht, Qualitätsprüfung, datenbasierte Paarauswahl.
- **17-Schritt-Prüfung vor jedem Trade**, Risk Engine mit Vetorecht, Kill Switch, 6 Betriebsmodi, automatische Verlustgrenzen.
- **Backtests mit realen Kosten** (Maker/Taker, Spread, Slippage, FX, Teilausführungen, Kurslücken), Walk-Forward, Deflated Sharpe, Monte Carlo, Stresstest.
- **Model Router**: ALGORITHM_ONLY / AI_ASSISTED, ECO / BALANCED / PERFORMANCE, Budgets nur nach deiner Freigabe.
- **Dashboard** mit Einrichtungsassistent, Einstellungen, Freigaben, KI-Kosten pro Agent, Diagnose, Steuerexport.
- **Steuerdokumentation** Kanton Schwyz/ESTV und CHF-Export ([docs/STEUERN_REGULATORIK.md](docs/STEUERN_REGULATORIK.md)).

## Dokumente
[INSTALL](INSTALL.md) · [ACCEPTANCE](ACCEPTANCE.md) · [ARCHITECTURE](ARCHITECTURE.md) · [RISK_POLICY](RISK_POLICY.md) · [SECURITY](SECURITY.md) ·
[MODEL_ROUTING](MODEL_ROUTING.md) · [RESEARCH](RESEARCH.md) · [KNOWN_ISSUES](KNOWN_ISSUES.md) · [CHANGELOG](CHANGELOG.md) ·
[Steuern](docs/STEUERN_REGULATORIK.md) · [Broker-Anbindung](docs/BROKER_INTEGRATION.md)

## Eigentümer-Aktionen (nur du)
| Aktion | Wo |
|---|---|
| Risikowerte ändern | Dashboard → Einstellungen (macht jede Signatur ungültig) |
| Risikopolitik signieren | `python -m ats.cli approve-risk --owner "Name"` |
| KI-Budget freigeben / widerrufen | Dashboard → KI & Agenten oder `python -m ats.cli ai approve-budget --daily X --monthly Y` |
| Notfallstopp | Dashboard → Steuerung oder `python -m ats.cli kill --reason "..."` |
| Zugangsdaten | Dashboard → Einrichtung oder `python -m ats.cli setup` |
