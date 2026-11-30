# Broker-Anbindung

## Status Kraken (30.11.2026)
`ats/clients/kraken.py` implementiert den Adapter vollständig. Die **öffentlichen** Teile sind live getestet. Die **privaten** Teile sind gegen den offiziellen Signatur-Testvektor und eine dokumentierte Simulation getestet, aber **nicht** gegen ein echtes Konto.
Freischaltung für Live erst nach: signierter Risikopolitik, `live_capital > 0`, `KRAKEN_PRIVATE_ENABLED=true`, API-Schlüssel ohne Auszahlungsrecht, Code-Review der Live-Verdrahtung (die Engine nutzt derzeit nur den `PaperBroker`) und mindestens 60 Tagen Paper sowie 20 Tagen Shadow mit einer validierten Strategie.
Erster echter Test mit Schlüsseln: `KrakenBroker.validate_order()` (Kraken `validate=true`, handelt nicht), danach `balances()`.

## Leitfaden für weitere Adapter (z. B. Interactive Brokers)

Ein Live-Adapter darf erst entstehen, wenn der Eigentümer Broker und Konto gewählt hat. Ablauf:

1. **Broker wählen** (Eigentümer): offizielles, dokumentiertes API; Paper-/Testumgebung vorhanden; API-Schlüssel ohne Auszahlungsrecht;
   Client-Order-IDs + Abfrage per Client-ID; Limit-Orders; Gebührenmodell bekannt; AGB erlauben automatisierten Handel.
2. **Adapter implementieren** als `BrokerClient` (`ats/clients/broker.py`): `submit_order`, `get_order(client_order_id)`
   (None = nie gesehen), `cancel_order`, `get_positions`, `get_cash`, `fills_since` (mit eindeutiger `exec_id`), `is_healthy`.
   Timeouts ⇒ `BrokerTimeout` (Zustand unbekannt), eindeutige Ablehnungen ⇒ `BrokerError`.
3. **Contract-Tests** wie `tests/test_execution.py` gegen die *Paper*-Umgebung des Brokers: Duplikat-ID, Timeout-Simulation,
   Teilfills, Stornierung, Abgleich, Rate-Limits.
4. **Shadow ≥ 20 Tage, Paper ≥ 60 Tage** mit echten Marktdaten; Abweichungen Fill vs. Annahme auswerten.
5. **Eigentümerfreigabe**: signierte Risikopolitik + ausdrücklicher Live-Entscheid; erst dann darf `RUNNING` in CLI/Dashboard entsperrt werden
   (Code-Änderung mit Review).
6. Start mit minimalem Kapital; Limits erst nach dokumentierter Bewährung anheben (nur durch den Eigentümer).

Marktdaten: mindestens zwei unabhängige Quellen für Live (`cross_check`), Read-only-Schlüssel.
