"""Kraken adapter tests.

Three clearly separated kinds:
  * OFFICIAL VECTOR  – signature checked against the example published in Kraken's docs.
  * LIVE PUBLIC      – real calls to api.kraken.com (marked `network`, skipped if unreachable).
  * SIMULATED        – private endpoints against a documented fake (FakeKraken). These are NOT
                       broker integration tests; no real account was used.
"""
import json
import urllib.parse
from decimal import Decimal

import pytest

from ats.clients.broker import BrokerError, BrokerTimeout
from ats.clients.kraken import (CallCounter, KrakenBroker, KrakenError, KrakenMarketData, KrakenRateLimited, KrakenREST,
                                OrderValidationError, PairInfo, PrivateApiDisabled, kraken_cl_ord_id, kraken_signature)
from ats.core.types import OrderRequest, OrderStatus, Side


# ------------------------------------------------------------------ official vector
def test_signature_matches_kraken_documentation_example():
    # https://docs.kraken.com/api/docs/guides/spot-rest-auth  (example: buy 1.25 XBTUSD @ 37500)
    secret = "kQH5HW/8p1uGOVjbgWA7FunAmGO8lsSUXNsu3eow76sz84Q18fWxnyRzBHCd3pd5nE9qa99HAZtuZuj6F1huXg=="
    body = "nonce=1616492376594&ordertype=limit&pair=XBTUSD&price=37500&type=buy&volume=1.25"
    assert kraken_signature("/0/private/AddOrder", body, "1616492376594", secret) == \
        "4/dpxb3iT4tp/ZCVEwSnEsLxx0bqyhLpdfOpc6fn7OR8+UClSV5n9E6aSS8MPtnRfp32bAb0nmbRn6H8ndwLUQ=="


# ------------------------------------------------------------------ pure logic
XBTUSD = PairInfo("XXBTZUSD", "XBTUSD", "XBT/USD", "XXBT", "ZUSD", 1, 8, 5, Decimal("0.00006"), Decimal("0.5"), Decimal("0.1"), "online")


def test_normalize_rounds_conservatively_and_enforces_minimums():
    q, p = XBTUSD.normalize(Side.BUY, Decimal("0.123456789"), Decimal("59310.37"))
    assert q == Decimal("0.12345678") and p == Decimal("59310.3")          # buy price rounded DOWN
    _, p = XBTUSD.normalize(Side.SELL, Decimal("0.01"), Decimal("59310.31"))
    assert p == Decimal("59310.4")                                          # sell price rounded UP
    with pytest.raises(OrderValidationError):
        XBTUSD.normalize(Side.BUY, Decimal("0.00001"), Decimal("59000"))   # below ordermin
    halted = PairInfo(**{**XBTUSD.__dict__, "status": "cancel_only"})
    with pytest.raises(OrderValidationError):
        halted.normalize(Side.BUY, Decimal("0.01"), Decimal("59000"))


def test_call_counter_waits_instead_of_hitting_limit():
    t = {"now": 0.0}
    slept = []
    def sleep(s):
        slept.append(s); t["now"] += s
    c = CallCounter("starter", sleep=sleep, clock=lambda: t["now"])
    for _ in range(14):
        c.acquire(1)
    assert not slept
    c.acquire(1)
    assert slept and c.value <= c.max - 1


def test_private_api_disabled_by_default(monkeypatch):
    monkeypatch.delenv("KRAKEN_PRIVATE_ENABLED", raising=False)
    r = KrakenREST(api_key="k", api_secret="c2VjcmV0")
    assert not r.private_enabled
    with pytest.raises(PrivateApiDisabled):
        r.private("Balance")
    assert "c2VjcmV0" not in repr(r)
    with pytest.raises(PrivateApiDisabled):
        KrakenBroker(KrakenMarketData(r), r, ["XBTUSD"])


def test_error_mapping_and_public_retry():
    calls = []
    def transport(method, url, headers, body):
        calls.append(url)
        if len(calls) < 3:
            return 200, json.dumps({"error": ["EAPI:Rate limit exceeded"]})
        return 200, json.dumps({"error": [], "result": {"unixtime": 1}})
    r = KrakenREST(private_enabled=False, transport=transport, sleep=lambda s: None)
    assert r.public("Time") == {"unixtime": 1} and len(calls) == 3
    r2 = KrakenREST(private_enabled=False, transport=lambda *a: (200, json.dumps({"error": ["EGeneral:Invalid arguments"]})), sleep=lambda s: None)
    with pytest.raises(KrakenError):
        r2.public("Ticker", {"pair": "NOPE"})
    r3 = KrakenREST(private_enabled=False, transport=lambda *a: (200, json.dumps({"error": ["EAPI:Rate limit exceeded"]})), sleep=lambda s: None)
    with pytest.raises(KrakenRateLimited):
        r3.public("Time", retries=1)


# ------------------------------------------------------------------ SIMULATED private API
class FakeKraken:
    """Behaviour modelled on the documented endpoints (AddOrder, OpenOrders, ClosedOrders,
    QueryTrades, CancelOrder, BalanceEx, AssetPairs, Ticker, SystemStatus). SIMULATION ONLY."""

    def __init__(self, timeout_after_add=False):
        self.orders, self.trades, self.n = {}, {}, 0
        self.balances = {"CHF": Decimal("1000"), "XXBT": Decimal("0")}
        self.timeout_after_add = timeout_after_add
        self.sent = []

    def __call__(self, method, url, headers, body):
        path = urllib.parse.urlparse(url).path
        q = dict(urllib.parse.parse_qsl(urllib.parse.urlparse(url).query))
        p = dict(urllib.parse.parse_qsl(body.decode())) if body else {}
        if path.startswith("/0/private/"):
            assert headers["API-Key"] == "key" and headers["API-Sign"]
            assert "leverage" not in p and "reduce_only" not in p      # spot only
        name = path.rsplit("/", 1)[1]
        self.sent.append((name, p or q))
        ok = lambda r: (200, json.dumps({"error": [], "result": r}))
        if name == "AssetPairs":
            return ok({"XBTCHF": {"altname": "XBTCHF", "wsname": "XBT/CHF", "base": "XXBT", "quote": "CHF", "pair_decimals": 1,
                                  "lot_decimals": 8, "cost_decimals": 5, "ordermin": "0.00006", "costmin": "0.5", "tick_size": "0.1",
                                  "status": "online"}})
        if name == "SystemStatus":
            return ok({"status": "online"})
        if name == "AddOrder":
            if any(o["cl_ord_id"] == p["cl_ord_id"] and o["status"] == "open" for o in self.orders.values()):
                return 200, json.dumps({"error": ["EOrder:Duplicate cl_ord_id"]})
            self.n += 1
            txid = f"OTX{self.n:03d}"
            vol, price = Decimal(p["volume"]), Decimal(p["price"])
            tid = f"T{self.n:03d}"
            fee = (vol * price * Decimal("0.008")).quantize(Decimal("0.00001"))
            self.orders[txid] = {"cl_ord_id": p["cl_ord_id"], "status": "closed", "vol": p["volume"], "vol_exec": p["volume"],
                                 "price": p["price"], "fee": str(fee), "opentm": 1, "trades": [tid],
                                 "descr": {"pair": p["pair"], "type": p["type"]}}
            self.trades[tid] = {"pair": p["pair"], "type": p["type"], "vol": p["volume"], "price": p["price"], "fee": str(fee), "time": 1.0}
            sgn = 1 if p["type"] == "buy" else -1
            self.balances["XXBT"] += sgn * vol
            self.balances["CHF"] -= sgn * vol * price + fee
            if self.timeout_after_add:
                self.timeout_after_add = False
                raise TimeoutError("read timeout")
            return ok({"txid": [txid], "descr": {"order": "..."}})
        if name in ("OpenOrders", "ClosedOrders"):
            want = "open" if name == "OpenOrders" else "closed"
            sel = {k: o for k, o in self.orders.items() if o["cl_ord_id"] == p.get("cl_ord_id") and (o["status"] == "open") == (want == "open")}
            return ok({want: sel})
        if name == "QueryTrades":
            return ok({t: self.trades[t] for t in p["txid"].split(",")})
        if name == "QueryOrders":
            return ok({t: self.orders[t] for t in p["txid"].split(",") if t in self.orders})
        if name == "BalanceEx":
            return ok({a: {"balance": str(v), "hold_trade": "0"} for a, v in self.balances.items()})
        if name == "CancelOrder":
            return 200, json.dumps({"error": ["EOrder:Unknown order"]})
        if name == "CancelAll":
            return ok({"count": 0})
        raise AssertionError(f"unexpected endpoint {name}")


def broker(fake):
    rest = KrakenREST("key", "c2VjcmV0c2VjcmV0", private_enabled=True, transport=fake, sleep=lambda s: None)
    return KrakenBroker(KrakenMarketData(rest), rest, ["XBTCHF"])


def req(cid="ats-1", qty="0.001", px="49800.07"):
    return OrderRequest(cid, "XBTCHF", Side.BUY, Decimal(qty), "limit", Decimal(px), None, "d1", post_only=True)


def test_sim_order_roundtrip_with_cl_ord_id_and_fills():
    fake = FakeKraken()
    b = broker(fake)
    bo = b.submit_order(req())
    assert bo.status == OrderStatus.FILLED and bo.filled_qty == Decimal("0.001")
    add = [p for n, p in fake.sent if n == "AddOrder"][0]
    assert add["cl_ord_id"] == kraken_cl_ord_id("ats-1") and len(add["cl_ord_id"]) == 32
    assert add["price"] == "49800.0" and add["oflags"] == "post" and "deadline" in add
    fills = b.fills_since("ats-1")
    assert fills[0].exec_id == "T001" and fills[0].fee > 0
    assert b.get_positions() == {"XBTCHF": Decimal("0.001")}
    assert b.get_cash() < Decimal("1000")


def test_sim_timeout_then_reconcile_finds_order_no_duplicate(db, clock):
    from ats.execution.engine import ExecutionEngine
    fake = FakeKraken(timeout_after_add=True)
    b = broker(fake)
    e = ExecutionEngine(db, b, clock, sleep=lambda s: None)
    st = e.submit(req("ats-T"), Decimal("1000"))
    assert st == OrderStatus.FILLED
    assert sum(1 for n, _ in fake.sent if n == "AddOrder") == 1


def test_sim_unknown_order_lookup_returns_none():
    assert broker(FakeKraken()).get_order("never-sent") is None


def test_validation_blocks_before_sending():
    fake = FakeKraken()
    with pytest.raises(OrderValidationError):
        broker(fake).submit_order(req(qty="0.00001"))
    assert not any(n == "AddOrder" for n, _ in fake.sent)


# ------------------------------------------------------------------ LIVE public API
def _reachable():
    try:
        return KrakenMarketData().system_status() in ("online", "maintenance", "cancel_only", "post_only")
    except Exception:
        return False


live = pytest.mark.skipif(not _reachable(), reason="api.kraken.com not reachable – NOT TESTED")


@pytest.mark.network
@live
def test_live_public_pairs_ticker_ohlc():
    md = KrakenMarketData()
    btc = md.pair("XBTUSD")
    assert btc.base == "XXBT" and btc.ordermin > 0 and btc.tick_size > 0
    q = md.quote("XBTUSD")
    assert Decimal(0) < q.bid <= q.ask and q.spread_bps < 50
    rows = md.ohlc("XBTUSD", 1440)
    assert 100 < len(rows) <= 721
    ts = [int(r[0]) for r in rows]
    assert ts == sorted(ts) and len(set(ts)) == len(ts)
    assert abs((md.server_time() - __import__("datetime").datetime.now(__import__("datetime").timezone.utc)).total_seconds()) < 120


# ------------------------------------------------------------------ SIMULATED: realistic edge cases (review 30.11.2026)
class RealisticFakeKraken(FakeKraken):
    """Adds behaviour of the real API that hid review findings 1-5:
    trades report the pair KEY (XXBTZUSD); USD-quoted pair; balances with hold_trade; QueryOrders by txid;
    optional lagging visibility, HTTP 502 after acceptance, rate limit during lookup, resting orders."""

    def __init__(self, lag=0, fail_after_add=None, lookup_error_once=False, rest_orders=False):
        super().__init__()
        self.balances = {"CHF": Decimal("500"), "ZUSD": Decimal("600"), "XXBT": Decimal("0")}
        self.hold = {}
        self.lag, self.fail_after_add, self.lookup_error_once, self.rest_orders = lag, fail_after_add, lookup_error_once, rest_orders

    def __call__(self, method, url, headers, body):
        path = urllib.parse.urlparse(url).path
        name = path.rsplit("/", 1)[1]
        p = dict(urllib.parse.parse_qsl(body.decode())) if body else {}
        ok = lambda r: (200, json.dumps({"error": [], "result": r}))
        if name == "AssetPairs":
            return ok({"XXBTZUSD": {"altname": "XBTUSD", "wsname": "XBT/USD", "base": "XXBT", "quote": "ZUSD", "pair_decimals": 1,
                                    "lot_decimals": 8, "cost_decimals": 5, "ordermin": "0.00006", "costmin": "0.5", "tick_size": "0.1",
                                    "status": "online"}})
        if name in ("OpenOrders", "ClosedOrders", "QueryOrders"):
            self.sent.append((name, p))
            if self.lookup_error_once:
                self.lookup_error_once = False
                return 200, json.dumps({"error": ["EAPI:Rate limit exceeded"]})
            if self.lag > 0:
                self.lag -= 1
                return ok({"open": {}} if name == "OpenOrders" else ({"closed": {}} if name == "ClosedOrders" else {}))
            if name == "QueryOrders":
                return ok({t: self.orders[t] for t in p["txid"].split(",") if t in self.orders})
        if name == "BalanceEx":
            self.sent.append((name, p))
            return ok({a: {"balance": str(v), "hold_trade": str(self.hold.get(a, 0))} for a, v in self.balances.items()})
        if name == "AddOrder":
            r = super().__call__(method, url, headers, body)
            if r[0] == 200 and "result" in json.loads(r[1]):
                txid = json.loads(r[1])["result"]["txid"][0]
                o = self.orders[txid]
                tr = self.trades[o["trades"][0]]
                tr["pair"] = "XXBTZUSD"                      # real API: pair KEY, not altname
                if p["type"] == "buy":                        # USD pair: move USD, not CHF
                    cost = Decimal(p["volume"]) * Decimal(p["price"]) + Decimal(o["fee"])
                    self.balances["CHF"] += cost; self.balances["ZUSD"] -= cost
                if self.rest_orders:                          # resting: nothing filled, funds on hold
                    o.update(status="open", vol_exec="0", trades=[])
                    self.balances["XXBT"] -= Decimal(p["volume"]); self.balances["ZUSD"] += cost
                    self.hold["ZUSD"] = cost
            if self.fail_after_add:
                code, self.fail_after_add = self.fail_after_add, None
                return code, "<html>Bad Gateway</html>"
            return r
        return super().__call__(method, url, headers, body)


def usd_broker(fake, fx=Decimal("0.8")):
    rest = KrakenREST("key", "c2VjcmV0c2VjcmV0", private_enabled=True, transport=fake, sleep=lambda s: None)
    return KrakenBroker(KrakenMarketData(rest), rest, ["XBTUSD"], fx_fn=lambda c: Decimal(1) if c == "CHF" else fx)


def usd_req(cid="ats-U", qty="0.001", px="59000"):
    return OrderRequest(cid, "XBTUSD", Side.BUY, Decimal(qty), "limit", Decimal(px), None, "d1", fx_to_chf=Decimal("0.8"))


def test_sim_fills_use_altname_usd_currency_and_fx():                       # finding 4
    fake = RealisticFakeKraken(); b = usd_broker(fake)
    b.submit_order(usd_req())
    f = b.fills_since("ats-U")[0]
    assert f.symbol == "XBTUSD" and f.currency == "USD" and f.fx_to_chf == Decimal("0.8")
    assert b.get_positions() == {"XBTUSD": Decimal("0.001")}


def test_sim_5xx_after_addorder_is_unknown_not_rejected(db, clock):         # finding 2
    from ats.execution.engine import ExecutionEngine
    fake = RealisticFakeKraken(fail_after_add=502); b = usd_broker(fake)
    e = ExecutionEngine(db, b, clock, sleep=lambda s: None)
    st = e.submit(usd_req("ats-5"), Decimal("1000"))
    assert st == OrderStatus.FILLED                     # found via reconciliation, booked
    assert sum(1 for n, _ in fake.sent if n == "AddOrder") == 1
    assert e.local_positions() == {"XBTUSD": Decimal("0.001")}


def test_sim_lookup_error_after_addorder_is_unknown_not_rejected(db, clock):  # finding 1
    from ats.execution.engine import ExecutionEngine
    fake = RealisticFakeKraken(lookup_error_once=True); b = usd_broker(fake)
    e = ExecutionEngine(db, b, clock, sleep=lambda s: None)
    st = e.submit(usd_req("ats-L"), Decimal("1000"))
    assert st == OrderStatus.FILLED and sum(1 for n, _ in fake.sent if n == "AddOrder") == 1


def test_sim_lagging_visibility_never_resends_before_deadline(db, clock):   # finding 3
    from ats.execution.engine import ExecutionEngine
    fake = RealisticFakeKraken(lag=10); b = usd_broker(fake)
    b._txids.clear()
    orig = b.submit_order
    def drop_txid(req):           # simulate a timeout: AddOrder reached Kraken, response lost
        try:
            orig(req)
        finally:
            b._txids.clear()
        raise AssertionError("unreachable")
    from ats.clients.broker import BrokerTimeout as BT
    def timeout_submit(req):
        try:
            drop_txid(req)
        except Exception:
            pass
        raise BT("response lost")
    b.submit_order = timeout_submit
    e = ExecutionEngine(db, b, clock, sleep=lambda s: None)
    assert e.submit(usd_req("ats-G"), Decimal("1000")) == OrderStatus.UNKNOWN
    e.reconcile_all()                                     # still lagging, inside grace -> stays UNKNOWN
    assert db.q("SELECT status FROM orders")[0]["status"] == "UNKNOWN"
    fake.lag = 0
    clock.advance(seconds=120)
    e.reconcile_all()                                     # now visible -> adopted, never resent
    assert db.q("SELECT status FROM orders")[0]["status"] == "FILLED"
    assert sum(1 for n, _ in fake.sent if n == "AddOrder") == 1


def test_sim_hold_trade_not_double_counted_and_usd_cash_in_chf():            # findings 5 + 6
    fake = RealisticFakeKraken(rest_orders=True); b = usd_broker(fake)
    before = b.get_cash()
    assert before == Decimal("500") + Decimal("600") * Decimal("0.8")
    b.submit_order(usd_req("ats-R"))                       # resting buy -> USD on hold
    assert b.get_cash() == before                          # total balance unchanged (engine reserves itself)


def test_sim_insufficient_usd_is_rejected_locally_without_sending():         # finding 6
    fake = RealisticFakeKraken(); fake.balances["ZUSD"] = Decimal("5"); b = usd_broker(fake)
    with pytest.raises(BrokerError, match="insufficient"):
        b.submit_order(usd_req("ats-X"))
    assert not any(n == "AddOrder" for n, _ in fake.sent)
