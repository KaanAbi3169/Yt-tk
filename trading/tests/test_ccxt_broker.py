"""Tests for the PROPOSAL CcxtBroker skeleton, driven by a fake CCXT exchange (and the real ccxt
exception hierarchy where ccxt is installed).

Focus is the engine reconcile contract and the safety fixes from the independent QA review:
  * get_order returns None ONLY after a conclusive lookup; an undetermined fate RAISES BrokerTimeout
    (so the engine keeps the order UNKNOWN and never double-orders);
  * a hard server-side expiry is always sent, and an exchange that cannot express one is refused;
  * ambiguous errors -> BrokerTimeout; definite rejection -> BrokerError; nothing returned as a value;
  * spot-only, no naked short (free balance), Decimal/UTC/CHF, fee-in-base converted to quote.
"""
from datetime import datetime, timezone
from decimal import Decimal

import pytest

from ats.clients.broker import BrokerError, BrokerTimeout
from ats.clients.ccxt_broker import (CcxtBroker, EXCHANGE_PROFILES, ExchangeProfile, ccxt_cl_ord_id)
from ats.core.types import OrderRequest, OrderStatus, Side


class _Cx(Exception):
    pass


class NetworkError(_Cx):
    pass


class InsufficientFunds(_Cx):
    pass


def _named(name):
    return type(name, (_Cx,), {})


OrderNotFound = _named("OrderNotFound")


class FixedClock:
    def now(self):
        return datetime(2026, 12, 1, 12, 0, tzinfo=timezone.utc)


class FakeExchange:
    def __init__(self, ex_id="coinbase", honors=False):
        self.id = ex_id
        self.honors = honors
        self.markets = {"BTC/USD": {"base": "BTC", "quote": "USD", "spot": True,
                                    "limits": {"amount": {"min": 0.0001}, "cost": {"min": 5}}}}
        self._orders: dict[str, dict] = {}
        self._trades: list[dict] = []
        self.balance = {"free": {"USD": 1000.0, "BTC": 0.5}, "total": {"USD": 1000.0, "BTC": 0.5}}
        self.raise_on_create = None
        self.raise_on_fetch = None
        self.last_params = None
        self._n = 0

    def load_markets(self):
        return self.markets

    def amount_to_precision(self, symbol, amount):
        return f"{amount:.8f}"

    def price_to_precision(self, symbol, price):
        return f"{price:.2f}"

    def create_order(self, symbol, type_, side, amount, price, params):
        self.last_params = params
        if self.raise_on_create is not None:
            raise self.raise_on_create
        self._n += 1
        oid = f"EX-{self._n}"
        cid = params.get("clientOrderId") if self.honors else f"ccxt-{self._n}"
        o = {"id": oid, "clientOrderId": cid, "symbol": symbol, "side": side, "type": type_,
             "amount": amount, "filled": amount, "average": price, "status": "closed",
             "fee": {"cost": 1.6, "currency": "USD"}, "timestamp": 1764590400000,
             "info": {"client_order_id": cid}}
        self._orders[oid] = o
        self._trades.append({"order": oid, "symbol": symbol, "side": side, "amount": amount,
                             "price": price, "fee": {"cost": 1.6, "currency": "USD"},
                             "id": f"T-{self._n}", "timestamp": 1764590400000})
        return o

    def seed(self, clid, oid="EX-seed", symbol="BTC/USD", status="open"):
        self._orders[oid] = {"id": oid, "clientOrderId": clid, "symbol": symbol, "side": "buy",
                             "amount": 0.01, "filled": 0.0, "average": None, "status": status,
                             "fee": {"cost": 0}, "timestamp": 1764590400000, "info": {"client_order_id": clid}}

    def fetch_order(self, oid, symbol=None, params=None):
        if self.raise_on_fetch is not None:
            raise self.raise_on_fetch
        params = params or {}
        if oid is not None and oid in self._orders:
            return self._orders[oid]
        want = params.get("clientOrderId")
        for o in self._orders.values():
            if want is not None and o["clientOrderId"] == want:
                return o
        raise OrderNotFound("not found")

    def fetch_open_orders(self, symbol):
        return [o for o in self._orders.values() if o["symbol"] == symbol and o["status"] == "open"]

    def fetch_closed_orders(self, symbol):
        return [o for o in self._orders.values() if o["symbol"] == symbol and o["status"] == "closed"]

    def fetch_balance(self):
        return self.balance

    def fetch_my_trades(self, symbol, since=None):
        return [t for t in self._trades if t["symbol"] == symbol]

    def cancel_order(self, oid, symbol=None):
        if oid in self._orders:
            self._orders[oid]["status"] = "canceled"
        return {"id": oid}


def _broker(ex=None, enabled=True, fx=Decimal("0.90"), profile=None):
    ex = ex if ex is not None else FakeExchange("coinbase", honors=False)
    return CcxtBroker(ex, ["BTC/USD"], clock=FixedClock(), fx_fn=lambda c: fx,
                      cash_currencies=("USD",), enabled=enabled,
                      profile=profile or EXCHANGE_PROFILES["coinbase"])


def _req(side=Side.BUY, qty="0.01", price="50000", post_only=False, cid="cid-abc"):
    return OrderRequest(client_order_id=cid, symbol="BTC/USD", side=side, qty=Decimal(qty),
                        order_type="limit", limit_price=Decimal(price), post_only=post_only)


# ---- construction / gating --------------------------------------------------------------------
def test_fx_fn_is_required():
    with pytest.raises(ValueError):
        CcxtBroker(FakeExchange(), ["BTC/USD"], clock=FixedClock(), fx_fn=None)


def test_disabled_by_default_refuses_to_trade():
    b = CcxtBroker(FakeExchange(), ["BTC/USD"], clock=FixedClock(), fx_fn=lambda c: Decimal(1))
    with pytest.raises(BrokerError):
        b.submit_order(_req())


def test_resend_grace_is_positive():
    assert _broker().resend_grace_seconds > 0


def test_profiles_match_verified_facts():
    cb, bs = EXCHANGE_PROFILES["coinbase"], EXCHANGE_PROFILES["bitstamp"]
    assert (cb.honors_client_order_id, cb.supports_order_expiry) == (False, True)
    assert (bs.honors_client_order_id, bs.has_fetch_closed_orders, bs.supports_order_expiry) \
        == (True, False, False)


# ---- submit: expiry, mapping, failures --------------------------------------------------------
def test_submit_sends_hard_expiry_and_reconciles_in_process():
    ex = FakeExchange("coinbase", honors=False)
    b = _broker(ex)
    o = b.submit_order(_req())
    assert o.status == OrderStatus.FILLED and o.broker_order_id == "EX-1"
    assert ex.last_params["timeInForce"] == "GTD" and ex.last_params["end_time"].endswith("Z")
    assert b.get_order("cid-abc").broker_order_id == "EX-1"   # via stored exchange id


def test_submit_refused_without_order_expiry_support():
    b = _broker(FakeExchange("bitstamp", honors=True), profile=EXCHANGE_PROFILES["bitstamp"])
    with pytest.raises(BrokerError):
        b.submit_order(_req())


def test_post_only_refused():
    with pytest.raises(BrokerError):
        _broker().submit_order(_req(post_only=True))


def test_ambiguous_create_error_is_timeout():
    ex = FakeExchange(); ex.raise_on_create = NetworkError("reset")
    with pytest.raises(BrokerTimeout):
        _broker(ex).submit_order(_req())


def test_definite_rejection_raises_broker_error_not_timeout():
    ex = FakeExchange(); ex.raise_on_create = InsufficientFunds("no funds")
    with pytest.raises(BrokerError) as ei:
        _broker(ex).submit_order(_req())
    assert not isinstance(ei.value, BrokerTimeout)


def test_response_without_id_is_timeout():
    ex = FakeExchange()
    ex.create_order = lambda *a, **k: {"status": "open"}   # no id
    with pytest.raises(BrokerTimeout):
        _broker(ex).submit_order(_req())


def test_no_naked_short_uses_free_balance():
    with pytest.raises(BrokerError):
        _broker().submit_order(_req(side=Side.SELL, qty="1.0"))   # free BTC is only 0.5


def test_below_minimum_and_market_order_refused():
    b = _broker()
    with pytest.raises(BrokerError):
        b.submit_order(_req(qty="0.00001"))                       # below amount min
    bad = OrderRequest(client_order_id="m", symbol="BTC/USD", side=Side.BUY, qty=Decimal("0.01"),
                       order_type="market", limit_price=None)
    with pytest.raises(BrokerError):
        b.submit_order(bad)


# ---- reconcile safety (the core review finding) -----------------------------------------------
def test_coinbase_unreconcilable_raises_timeout_not_none():
    # after a restart the in-process map is empty; coinbase ignores our id and has no by-client-id
    # lookup -> we must NOT claim 'never seen'. get_order must raise, not return None.
    b = _broker(FakeExchange("coinbase", honors=False))
    b.submit_order(_req())
    b._cid_map.clear()
    with pytest.raises(BrokerTimeout):
        b.get_order("cid-abc")


def test_ambiguous_lookup_raises_not_none():
    ex = FakeExchange("coinbase", honors=False)
    b = _broker(ex)
    b.submit_order(_req())
    ex.raise_on_fetch = NetworkError("reset")
    with pytest.raises(BrokerTimeout):
        b.get_order("cid-abc")


def test_bitstamp_reconciles_by_client_id():
    ex = FakeExchange("bitstamp", honors=True)
    b = _broker(ex, profile=EXCHANGE_PROFILES["bitstamp"])
    ex.seed(ccxt_cl_ord_id("cid-abc"))                 # order placed in an earlier process
    assert b.get_order("cid-abc").broker_order_id == "EX-seed"


def test_bitstamp_order_not_found_is_conclusive_none():
    b = _broker(FakeExchange("bitstamp", honors=True), profile=EXCHANGE_PROFILES["bitstamp"])
    assert b.get_order("never-sent") is None


def test_bitstamp_ambiguous_lookup_raises():
    ex = FakeExchange("bitstamp", honors=True)
    ex.raise_on_fetch = NetworkError("reset")
    b = _broker(ex, profile=EXCHANGE_PROFILES["bitstamp"])
    with pytest.raises(BrokerTimeout):
        b.get_order("cid-abc")


# ---- accounting -------------------------------------------------------------------------------
def test_cash_uses_total_booked_in_chf():
    assert _broker(fx=Decimal("0.90")).get_cash() == Decimal("900.00")


def test_positions_are_held_base_totals():
    assert _broker().get_positions() == {"BTC/USD": Decimal("0.5")}


def test_fills_quote_currency_fx_and_utc():
    b = _broker(fx=Decimal("0.90"))
    b.submit_order(_req())
    f = b.fills_since("cid-abc")[0]
    assert f.currency == "USD" and f.fx_to_chf == Decimal("0.90")
    assert f.ts.tzinfo is not None and f.price == Decimal("50000.00") and f.fee == Decimal("1.6")


def test_fill_fee_in_base_is_converted_to_quote():
    ex = FakeExchange("coinbase", honors=False)
    b = _broker(ex)
    b.submit_order(_req())
    ex._trades[0]["fee"] = {"cost": 0.0001, "currency": "BTC"}   # fee charged in base
    f = b.fills_since("cid-abc")[0]
    assert f.currency == "USD" and f.fee == Decimal("0.0001") * Decimal("50000.00")


def test_fills_ambiguous_error_raises_not_silent_empty():
    ex = FakeExchange("coinbase", honors=False)
    b = _broker(ex)
    b.submit_order(_req())
    ex.fetch_my_trades = lambda *a, **k: (_ for _ in ()).throw(NetworkError("reset"))
    with pytest.raises(BrokerTimeout):
        b.fills_since("cid-abc")


def test_non_spot_market_refused():
    ex = FakeExchange()
    ex.markets["BTC/USD"]["spot"] = False
    with pytest.raises(BrokerError):
        _broker(ex).submit_order(_req())


# ---- from_config ------------------------------------------------------------------------------
def test_from_config_unknown_exchange():
    with pytest.raises(BrokerError):
        CcxtBroker.from_config({"exchange": "definitely_not_an_exchange"},
                               universe=["BTC/USD"], clock=FixedClock(), fx_fn=lambda c: Decimal(1))


# ---- round-2 review fixes ---------------------------------------------------------------------
class RoundingUpExchange(FakeExchange):
    def price_to_precision(self, symbol, price):
        return f"{price + 1:.2f}"   # simulate ccxt rounding the price UP past the caller's limit


def test_rounding_above_buy_limit_is_refused():
    with pytest.raises(BrokerError):
        _broker(RoundingUpExchange("coinbase", honors=False)).submit_order(_req())


def test_is_healthy_true_when_fetch_status_unsupported():
    ex = FakeExchange(); ex.has = {"fetchStatus": None}   # coinbase/bitstamp report None here
    assert _broker(ex).is_healthy() is True


def test_get_order_empty_payload_is_timeout_not_none():
    b = _broker()
    b._find = lambda cid: {}          # a non-None but empty payload is not proof of absence
    with pytest.raises(BrokerTimeout):
        b.get_order("cid-abc")


def test_fills_missing_required_field_is_rejected():
    ex = FakeExchange("coinbase", honors=False)
    b = _broker(ex)
    b.submit_order(_req())
    ex._trades[0]["price"] = None     # a fill we cannot book must raise, not invent a price of 0
    with pytest.raises(BrokerError):
        b.fills_since("cid-abc")


def test_real_ccxt_find_classification():
    ccxt = pytest.importorskip("ccxt")

    class FindRaiser(FakeExchange):
        def __init__(self, exc):
            super().__init__("bitstamp", honors=True)
            self._exc = exc

        def fetch_order(self, oid, symbol=None, params=None):
            raise self._exc

    # OrderNotFound on the by-client-id path -> conclusive None
    b1 = _broker(FindRaiser(ccxt.OrderNotFound("no")), profile=EXCHANGE_PROFILES["bitstamp"])
    assert b1.get_order("cid-x") is None
    # a transient network error -> BrokerTimeout, never None
    b2 = _broker(FindRaiser(ccxt.NetworkError("reset")), profile=EXCHANGE_PROFILES["bitstamp"])
    with pytest.raises(BrokerTimeout):
        b2.get_order("cid-x")


# ---- round-3 hardening (close the latent None paths) ------------------------------------------
def test_mapped_fetch_returning_none_is_timeout_not_none():
    ex = FakeExchange("coinbase", honors=False)
    b = _broker(ex)
    b.submit_order(_req())
    ex.fetch_order = lambda *a, **k: None   # we hold the id; a None result is undetermined
    with pytest.raises(BrokerTimeout):
        b.get_order("cid-abc")


def test_submit_refuses_symbol_outside_universe():
    b = _broker()
    out = OrderRequest(client_order_id="o", symbol="ETH/USD", side=Side.BUY, qty=Decimal("0.01"),
                       order_type="limit", limit_price=Decimal("3000"))
    with pytest.raises(BrokerError):
        b.submit_order(out)


def test_fills_unknown_side_is_rejected():
    ex = FakeExchange("coinbase", honors=False)
    b = _broker(ex)
    b.submit_order(_req())
    ex._trades[0]["side"] = "short"          # neither buy nor sell
    with pytest.raises(BrokerError):
        b.fills_since("cid-abc")


# ---- real ccxt exception hierarchy (only where ccxt is installed) -----------------------------
def test_real_ccxt_exception_classification():
    ccxt = pytest.importorskip("ccxt")

    class RaisingExchange(FakeExchange):
        def __init__(self, exc):
            super().__init__("coinbase", honors=False)
            self._exc = exc

        def create_order(self, *a, **k):
            self.last_params = a[-1] if a else None
            raise self._exc

    # ccxt.InvalidOrder is an ExchangeError subclass -> definite rejection
    with pytest.raises(BrokerError) as ei:
        _broker(RaisingExchange(ccxt.InvalidOrder("bad"))).submit_order(_req())
    assert not isinstance(ei.value, BrokerTimeout)
    # ccxt.RateLimitExceeded is a NetworkError subclass -> ambiguous
    with pytest.raises(BrokerTimeout):
        _broker(RaisingExchange(ccxt.RateLimitExceeded("slow down"))).submit_order(_req())
