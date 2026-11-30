# Broker-Anbindung (Leitfaden für den ersten echten Adapter)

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
