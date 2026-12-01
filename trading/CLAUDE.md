# CLAUDE.md – Arbeitsregeln für Claude in `trading/`

Autonomes Trading-System. **Priorität: Sicherheit > Kapitalerhalt > Datenqualität > Zuverlässigkeit > Nettoprofit > Effizienz > Geschwindigkeit.**

## Absolute Verbote
- `configs/risk_policy.toml` und `configs/risk_policy.approval.json` nicht ändern; `approve-risk`, `set-mode RUNNING`, `set-strategy-status` nicht ausführen (Eigentümeraktionen).
- Keine Orderausführung durch Modelle. Kein Abschwächen von Schutzmechanismen (Kill Switch, Gate, Risk Engine, Abgleich, Limits).
- `ats/strategies/`, `ats/risk_management/`, `ats/execution/`, `ats/orchestrator/gate.py`, `ats/clients/kraken.py`, `configs/` sind für Agenten **schreibgeschützt** (.claude/settings.json). Änderungen dort nur als Vorschlag (Branch + Begründung + Tests) zur Eigentümerfreigabe.
- `ai approve-budget`, `ai mode`, private Kraken-API: ausschliesslich Eigentümer. Keine kostenpflichtigen KI-Aufrufe ohne Budgetfreigabe.
- Keine Secrets lesen/ausgeben (`.env`). Keine Modell-IDs ausser denen in `configs/models.toml`.
- Keine erfundenen Kurse, Testergebnisse oder Performancezahlen. Synthetische Daten immer als SIMULATED kennzeichnen.
- Strategien nie wegen eines einzelnen Verlusts ändern; neue Strategien nur über `python -m ats.cli validate`.

## Arbeitsweise
- Vor jeder Änderung: `python3 -m pytest` (Baseline). Nach jeder Änderung: volle Suite + neue Tests für neues Verhalten.
- Fehler zuerst mit Test reproduzieren, dann beheben, dann in `KNOWN_ISSUES.md` (Fehlerdatenbank) und `CHANGELOG.md` eintragen.
- Kritische Änderungen (Risiko, Ausführung, Broker, Sicherheit, Strategie) ⇒ Branch + Review durch `independent-qa` + Eigentümerfreigabe.
- Agentendefinitionen: `.claude/agents/`. Modellwahl: `MODEL_ROUTING.md`.

## Befehle (Auszug, vollständig in INSTALL.md)
```
python3 -m pytest                       # Tests (~3 min; Kraken-Live-Tests werden ohne Netz übersprungen)
python3 -m ats.cli doctor               # Umgebung prüfen
python3 -m ats.cli data download        # offizielle Kraken-Historie (Cache)
python3 -m ats.cli validate             # Strategie-Validierung -> reports/
python3 -m ats.cli simulate --days 365 --fresh   # historisches Replay auf echten Kraken-Daten
python3 -m ats.cli status               # Modus, Policy-Status, Integrität
python3 -m ats.cli kill --reason "..."  # Notfallstopp (immer erlaubt)
DASHBOARD_USER=.. DASHBOARD_PASSWORD=.. python3 -m ats.cli dashboard
```
