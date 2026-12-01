# CCXT-Börsen – verifizierte Per-Exchange-Notizen (Vorschlag)

Diese Notizen gehören zum **Vorschlag** `ats/clients/ccxt_broker.py` (nicht verdrahtet, Handel per
Default gesperrt). Für Kraken bleibt der handgeschriebene Adapter `ats/clients/kraken.py` der primäre
Weg; CCXT ist nur die Option für **zusätzliche** Spot-Börsen.

Die folgenden Angaben wurden **aus `ccxt` 4.5.95 ausgelesen** (nicht aus dem Gedächtnis): aus
`exchange.describe()['has']` sowie dem Quelltext von `create_order`, `fetch_order`, `parse_order` und
`parse_trade`. **Bei jedem ccxt-Upgrade neu prüfen** – diese Details ändern sich.

## Warum ein Profil pro Börse nötig ist

Die „unified" CCXT-Schicht vereinheitlicht vieles, aber nicht alles. Für die Ausführungssicherheit
(Idempotenz, Reconcile ohne Doppelorder) zählen vier Eigenschaften, die pro Börse abweichen. Sie sind
in `EXCHANGE_PROFILES` kodiert:

| Feld | Bedeutung |
|---|---|
| `honors_client_order_id` | Sendet `create_order` **unsere** `clientOrderId` – oder erzeugt die Börse eine eigene? |
| `fetch_order_by_client_id` | Kann `fetch_order` eine Order über die `client_order_id` finden? |
| `has_fetch_closed_orders` | Gibt es `fetch_closed_orders` (sonst nur offene Orders + Einzelabfrage)? |
| `supports_post_only` | Wird Maker-only (Post-only) unterstützt? |

## Coinbase (Advanced Trade)

| Eigenschaft | Wert | Quelle |
|---|---|---|
| `honors_client_order_id` | **nein** | `create_order` setzt hart `client_order_id = '<brokerId>-'+uuid()` und liest keinen übergebenen Wert |
| `fetch_order_by_client_id` | nein | `fetch_order` nimmt nur die Exchange-Order-ID |
| `has_fetch_closed_orders` | ja | `has['fetchClosedOrders'] = True` |
| `supports_post_only` | ja | `has['createPostOnlyOrder'] = True`; `params={'postOnly': True}` → `post_only` |
| Präzision | `SIGNIFICANT_DIGITS` | `precisionMode` |
| Fill→Order-Verknüpfung | `trade['order'] = order_id` | `parse_trade` |

**Wichtigste Konsequenz:** Unsere deterministische ID ist bei Coinbase **nicht** der Reconcile-Schlüssel.
Der Wrapper muss die von der Börse erzeugte `client_order_id` **und** die Order-ID aus der
`create_order`-Antwort auslesen und darüber abgleichen. Kommt bei einem Timeout **keine** Antwort
zurück, gibt es keine ID → die Order ist UNKNOWN und darf innerhalb von `resend_grace_seconds`
**niemals** erneut gesendet werden; sie lässt sich dann nur über einen Scan der letzten Orders
(Symbol/Seite/Grösse/Zeitfenster) heuristisch wiederfinden.

## Bitstamp

| Eigenschaft | Wert | Quelle |
|---|---|---|
| `honors_client_order_id` | **ja** | `request['client_order_id'] = clientOrderId` (aus `params`) |
| `fetch_order_by_client_id` | ja | `fetch_order` akzeptiert `client_order_id` |
| `has_fetch_closed_orders` | **nein** | `has['fetchClosedOrders']` ist `None` → Reconcile über offene Orders + Einzelabfrage |
| `supports_post_only` | **nein** | kein `createPostOnlyOrder`; eine Maker-only-Garantie fehlt |
| Präzision | `SIGNIFICANT_DIGITS` | `precisionMode` |
| Fill→Order-Verknüpfung | `trade['order'] = order_id` | `parse_trade` |

**Konsequenzen:** Bitstamp honoriert unsere ID und kann sogar per `client_order_id` abfragen – damit
übersteht der Abgleich einen Neustart. Dafür fehlt `fetch_closed_orders` (eine gefüllte/verschwundene
Order wird über `fetch_order(client_order_id)` gefunden), und **Post-only** gibt es nicht: Der Wrapper
**verweigert** eine Post-only-Order, statt die Maker-only-Zusage still fallen zu lassen (sonst könnte
sie unerwartet Liquidität nehmen).

## Grenzen dieses Gerüsts

- **Cross-Restart-Reconcile** bei Börsen ohne `honors_client_order_id`/`fetch_order_by_client_id`
  (z. B. Coinbase) erfordert, dass die Engine die `broker_order_id` persistiert und beim Nachfassen
  mitgibt. In-Process hält der Wrapper die Zuordnung `unsere ID → Order-ID`; über einen Neustart
  hinweg ist sie leer (getestet in `tests/test_ccxt_broker.py`).
- `SIGNIFICANT_DIGITS`-Präzision und Mindestgrössen/-Notional stammen aus `load_markets()` und sind
  pro Börse gegen die Live-Daten zu prüfen, bevor echtes Geld fliesst.
- Freigabe durch den Eigentümer, Schlüssel ohne Auszahlungsrecht, `enabled=True` nur durch ihn und ein
  Review durch `independent-qa` bleiben Voraussetzung (siehe `docs/BROKER_INTEGRATION.md`).
