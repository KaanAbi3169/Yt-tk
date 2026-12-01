# CCXT-Börsen – verifizierte Per-Exchange-Notizen (Vorschlag)

Diese Notizen gehören zum **Vorschlag** `ats/clients/ccxt_broker.py` (nicht verdrahtet, Handel per
Default gesperrt). Für Kraken bleibt der handgeschriebene Adapter `ats/clients/kraken.py` der primäre
Weg; CCXT ist nur die Option für **zusätzliche** Spot-Börsen.

Die Angaben wurden **aus `ccxt` 4.5.95 ausgelesen** (nicht geraten): aus `describe()['has']` und dem
Quelltext von `create_order`, `fetch_order`, `parse_order`, `parse_trade`. **Bei jedem ccxt-Upgrade
neu prüfen.**

## Der Reconcile-Vertrag der Engine (warum das alles zählt)

`ats/execution/engine.py:reconcile_order` behandelt den Rückgabewert von `get_order(cid)` so:

- **`None` = „der Broker hat diese Order nachweislich nie gesehen"**. Nach Ablauf von
  `resend_grace_seconds` schliesst die Engine eine solche Order lokal (`orphan_order_closed`), gibt
  die Reservierung frei und erlaubt eine neue Order. Gibt der Adapter hier fälschlich `None` zurück,
  obwohl die Order in Wahrheit lebt, ist das die **Doppelorder-Konstellation**.
- **Geworfener `BrokerError`/`BrokerTimeout`** = „Zustand unklar" → die Engine lässt die Order UNKNOWN
  und fasst später nach. Kein Schliessen, kein Resend.

Daraus folgen die zwei harten Regeln dieses Adapters:

1. `get_order`/`_find` geben `None` **nur** nach einer vollständigen, erfolgreichen Abfrage zurück,
   die beweist, dass die Order nicht existiert. Jeder transiente Fehler **und** jede Börse, bei der
   die Order nicht über unsere ID auffindbar ist, führen zu `BrokerTimeout` (nicht `None`).
2. `resend_grace_seconds` ist nur ehrlich, wenn die Order nach Ablauf serverseitig **garantiert tot**
   ist. Der Adapter sendet deshalb mit **jeder** Order eine harte Frist
   (`timeInForce='GTD'` + `end_time = now + order_deadline_s`). Eine Börse, die keine harte Frist
   ausdrücken kann, wird **abgelehnt** (`supports_order_expiry=False`).

## Profil-Felder (`EXCHANGE_PROFILES`)

| Feld | Bedeutung |
|---|---|
| `honors_client_order_id` | Sendet `create_order` **unsere** `clientOrderId` – oder erzeugt die Börse eine eigene? |
| `fetch_order_by_client_id` | Kann `fetch_order` eine Order über die `client_order_id` finden? |
| `has_fetch_closed_orders` | Gibt es `fetch_closed_orders`? |
| `supports_post_only` | Wird Maker-only grundsätzlich unterstützt? |
| `supports_order_expiry` | Lässt sich eine harte serverseitige Frist (GTD + `end_time`) setzen? |

## Coinbase (Advanced Trade)

| Eigenschaft | Wert | Quelle |
|---|---|---|
| `honors_client_order_id` | **nein** | `create_order` setzt hart `client_order_id = '<brokerId>-'+uuid()` |
| `fetch_order_by_client_id` | nein | `fetch_order` nimmt nur die Exchange-Order-ID |
| `has_fetch_closed_orders` | ja | `has['fetchClosedOrders'] = True` |
| `supports_post_only` | ja (`createPostOnlyOrder`) | aber `'PO'` und `'GTD'` schliessen sich aus |
| `supports_order_expiry` | **ja** | `timeInForce='GTD'` + `end_time` (ISO8601 `…Z`) |
| Präzision | `SIGNIFICANT_DIGITS` | `precisionMode` |

**Konsequenz / Grenze (wichtig):** Weil Coinbase unsere ID ignoriert, ist der Reconcile-Schlüssel die
**Exchange-Order-ID aus der `create_order`-Antwort**. Solange der Prozess lebt, hält der Adapter die
Zuordnung `unsere ID → Order-ID` im Speicher. **Ist diese Zuordnung weg** (Timeout im `create_order`,
also keine Antwort; oder Neustart), kann die Order **nicht** über unsere ID gefunden werden → `get_order`
**wirft `BrokerTimeout`** (UNKNOWN), statt fälschlich `None` zu liefern. Das ist **fail-safe** (keine
Doppelorder), aber ein **Liveness-Problem**: Der Adapter kann das serverseitige GTD-Ende **nicht
beobachten** (ihm fehlt die Order-ID), also bleibt `get_order` dauerhaft bei `BrokerTimeout`; die Engine
lässt die Order für immer UNKNOWN und **gibt die Reservierung nie frei** – nach jedem `create_order`-Timeout
oder Neustart sperrt Coinbase also Kapital. Das heutige Interface `get_order(client_order_id)` liefert
nur diese eine ID, die Engine kann die persistierte `broker_order_id` damit **nicht** mitgeben. **Ein
„Scan der letzten Orders" ist bewusst nicht implementiert** – er wäre heuristisch (Symbol/Seite/Grösse/Zeit)
und unsicher. **Folge: Coinbase vor dem Wiring nicht freigeben**, bevor der Vertrag geklärt ist (Reconcile
über persistierte `broker_order_id`) oder ein Eskalationspfad (Alarm/Kill-Switch) definiert ist.

Post-only ist in diesem Gerüst **abgelehnt**: `'PO'` ist bei Coinbase nicht mit der harten GTD-Frist
kombinierbar, und eine Maker-Order ohne Frist passt nicht zum Reconcile-Modell.

## Bitstamp

| Eigenschaft | Wert | Quelle |
|---|---|---|
| `honors_client_order_id` | **ja** | `request['client_order_id'] = clientOrderId` |
| `fetch_order_by_client_id` | ja | `fetch_order` akzeptiert `client_order_id` |
| `has_fetch_closed_orders` | **nein** | `has['fetchClosedOrders']` ist `None` |
| `supports_post_only` | nein | kein `createPostOnlyOrder` |
| `supports_order_expiry` | **nein** | keine unified GTD/Frist |
| Präzision | `SIGNIFICANT_DIGITS` | `precisionMode` |

**Konsequenz:** Bitstamp honoriert unsere ID und kann per `client_order_id` abfragen – der Abgleich
überstünde also einen Neustart. **Aber** Bitstamp kann keine harte Frist setzen, deshalb **lehnt der
Adapter `submit_order` ganz ab**, statt eine unhaltbare `resend_grace_seconds`-Zusage zu machen. Die
Reconcile-Fähigkeit (per Client-ID) ist umgesetzt und getestet, damit Bitstamp sofort nutzbar wäre,
sobald ein sicherer Fristen-Pfad existiert.

## Weitere umgesetzte Punkte (aus dem QA-Review)

- `get_cash` nutzt **`total`** (nicht `free`) – die Engine zieht ihre Reservierungen selbst ab.
- `fx_fn` ist **Pflicht** (kein stilles 1:1-Buchen von Fremdwährung als CHF).
- Fills werden in der **Quote-Währung** gebucht; eine Gebühr in Base-Währung wird über den Fill-Preis
  in die Quote-Währung umgerechnet.
- **Spot-only erzwungen**: `market['spot']` muss `True` sein; `from_config` setzt `defaultType='spot'`.
- SELL ist auf das **frei verfügbare** Basisguthaben begrenzt (kein Naked Short).
- `fills_since` wirft bei mehrdeutigem Fehler `BrokerTimeout` (keine stillen verlorenen Fills).
- Ein Parse-Fehler **nach** erfolgreichem `create_order` wird zu `BrokerTimeout` (die Order lebt).
- `submit_order` erzwingt `symbol ∈ universe` (sonst könnte eine Order ausserhalb des Scan-Bereichs
  später fälschlich als „nie gesehen" gemeldet werden).
- `_find` wertet auch ein **leeres `fetch_order`-Ergebnis** (`None` ohne `OrderNotFound`) als
  `BrokerTimeout` – nie als „nie gesehen". Ein unbekannter Trade-`side` und ein aktiver Order-Zustand
  ohne `filled` werden abgelehnt statt mit Default gebucht.

## Verbleibende Grenzen

- **Cross-Restart-Reconcile / Liveness** bei Börsen ohne honors/by-client-id (Coinbase): unter dem
  heutigen Vertrag `get_order(client_order_id)` nicht lösbar – die Order bleibt fail-safe UNKNOWN und
  bindet Kapital (siehe Coinbase-Abschnitt). Lösung erfordert eine Vertragsänderung (Reconcile über
  persistierte `broker_order_id`) oder einen definierten Eskalationspfad; bis dahin Coinbase nicht wiren.
- `float()` an der ccxt-Grenze (`create_order`, `amount_to_precision`) ist unvermeidbar; intern bleibt
  alles `Decimal`.
- Freigabe durch den Eigentümer, Schlüssel ohne Auszahlungsrecht, `enabled=True` nur durch ihn und ein
  Review bleiben Voraussetzung (siehe `docs/BROKER_INTEGRATION.md`).
