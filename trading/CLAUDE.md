# CLAUDE.md – Arbeitsregeln für Claude in `trading/`

Autonomes Trading-System. **Priorität: Sicherheit > Kapitalerhalt > Datenqualität > Zuverlässigkeit > Nettoprofit > Effizienz > Geschwindigkeit.**

## Absolute Verbote
- `configs/risk_policy.toml` und `configs/risk_policy.approval.json` nicht ändern; `approve-risk`, `set-mode RUNNING`, `set-strategy-status` nicht ausführen (Eigentümeraktionen).
- Keine Orderausführung durch Modelle. Kein Abschwächen von Schutzmechanismen (Kill Switch, Gate, Risk Engine, Abgleich, Limits).
- Keine Secrets lesen/ausgeben (`.env`). Keine Modell-IDs ausser denen in `configs/models.toml`.
- Keine erfundenen Kurse, Testergebnisse oder Performancezahlen. Synthetische Daten immer als SIMULATED kennzeichnen.
- Strategien nie wegen eines einzelnen Verlusts ändern; neue Strategien nur über `python -m ats.cli validate`.

## Arbeitsweise
- Vor jeder Änderung: `python3 -m pytest` (Baseline). Nach jeder Änderung: volle Suite + neue Tests für neues Verhalten.
- Fehler zuerst mit Test reproduzieren, dann beheben, dann in `KNOWN_ISSUES.md` (Fehlerdatenbank) und `CHANGELOG.md` eintragen.
- Kritische Änderungen (Risiko, Ausführung, Broker, Sicherheit, Strategie) ⇒ Branch + Review durch `independent-qa` + Eigentümerfreigabe.
- Agentendefinitionen: `.claude/agents/`. Modellwahl: `MODEL_ROUTING.md`.

## Befehle
```
python3 -m pytest                       # Tests (~90 s)
python3 -m ats.cli validate             # Strategie-Validierung -> reports/
python3 -m ats.cli simulate --days 250 --fresh   # Paper-Simulation auf synthetischen Daten
python3 -m ats.cli status               # Modus, Policy-Status, Integrität
python3 -m ats.cli kill --reason "..."  # Notfallstopp (immer erlaubt)
DASHBOARD_USER=.. DASHBOARD_PASSWORD=.. python3 -m ats.cli dashboard
```
