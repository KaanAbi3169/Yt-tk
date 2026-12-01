"""Tests for the PROPOSAL CcxtBroker skeleton, driven by a fake CCXT exchange.

Proves the safety wrapper the real-money path depends on — WITHOUT installing ccxt:
  * disabled by default (cannot place a real order unless the owner enables it);
  * ambiguous exchange error after submit -> BrokerTimeout (UNKNOWN), never a silent retry;
  * definite rejection RAISES BrokerError (never returns the exception as a value);
  * spot-only: no naked short;
  * Decimal/UTC/CHF mapping of balances and fills;
  * per-exchange profiles: coinbase ignores our clientOrderId (reconcile via the stored exchange
    order id); bitstamp honours it but has no post-only (must be refused, not silently dropped).

The real per-exchange facts are verified in EXCHANGE_PROFILES against ccxt; here we only check the
wrapper reacts correctly to each profile, using a fake exchange.
"""
from datetime import datetime, timezone
from decimal import Decimal

import pytest

from ats.clients.broker import BrokerError, BrokerTimeout
from ats.clients.ccxt_broker import (CcxtBroker, EXCHANGE_PROFILES, ExchangeProfile, ccxt_cl_ord_id)
from ats.core.types import OrderRequest, OrderStatus, Side


class _CcxtError(Exception):
    """Mimic a ccxt exception matched by class NAME."""


class NetworkError(_CcxtError):
    pass


class InsufficientFunds(_CcxtError):
    pass


class FixedClock:
    def now(self):
        return datetime(2026, 12, 1, 12, 0, tzinfo=timezone.utc)


class FakeExchange:
    """Stand-in for a ccxt.Exchange (spot). `honors` controls whether a supplied clientOrderId is
    kept (bitstamp) or replaced by the exchange's own (coinbase)."""

    def __init__(self, ex_id="coinbase", honors=False):
        self.id = ex_id
        self.honors = honors
        self.markets = {"BTC/USD": {"base": "BTC", "quote": "USD",
                                    "limits": {"amount": {"min": 0.0001}, "cost": {"min": 5}}}}
        self._orders: dict[str, dict] = {}
        self._trades: list[dict] = []
        self.balance = {"free": {"USD": 1000.0, "BTC": 0.5}, "total": {"USD": 1000.0, "BTC": 0.5}}
        self.raise_on_create = None
        self._n = 0

    def load_markets(self):
        return self.markets

    def amount_to_precision(self, symbol, amount):
        return f"{amount:.8f}"

    def price_to_precision(self, symbol, price):
        return f"{price:.2f}"

    def create_order(self, symbol, type_, side, amount, price, params):
        if self.raise_on_create is not None:
            raise self.raise_on_create
        self._n += 1
        oid = f"EX-{self._n}"
        # coinbase-style: ignore the supplied id and generate our own; bitstamp-style: keep it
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

    def fetch_order(self, oid, symbol=None, params=None):
        params = params or {}
        if oid is not None and oid in self._orders:
            return self._orders[oid]
        want = params.get("clientOrderId")
        for o in self._orders.values():
            if want is not None and o["clientOrderId"] == want:
                return o
        raise _named("OrderNotFound")("not found")

    def fetch_open_orders(self, symbol):
        return [o for o in self._orders.values() if o["symbol"] == symbol and o["status"] == "open"]

    def fetch_closed_orders(self, symbol):
        return [o for o in self._orders.values() if o["symbol"] == symbol and o["status"] == "closed"]

    def fetch_balance(self):
        return self.balance

    def fetch_my_trades(self, symbol):
        return [t for t in self._trades if t["symbol"] == symbol]

    def cancel_order(self, oid, symbol=None):
        if oid in self._orders:
            self._orders[oid]["status"] = "canceled"
        return {"id": oid}


def _named(name):
    return type(name, (_CcxtError,), {})


def _broker(ex=None, enabled=True, fx=Decimal("0.90"), profile=None):
    ex = ex or FakeExchange()
    return CcxtBroker(ex, ["BTC/USD"], clock=FixedClock(), cash_currencies=("USD",),
                      fx_fn=lambda c: fx, enabled=enabled, profile=profile)


def _req(side=Side.BUY, qty="0.01", price="50000", post_only=False, cid="cid-abc"):
    return OrderRequest(client_order_id=cid, symbol="BTC/USD", side=side, qty=Decimal(qty),
                        order_type="limit", limit_price=Decimal(price), post_only=post_only)


# ---- gating / contract ------------------------------------------------------------------------
def test_disabled_by_default_refuses_to_trade():
    b = CcxtBroker(FakeExchange(), ["BTC/USD"], clock=FixedClock())  # enabled defaults False
    with pytest.raises(BrokerError):
        b.submit_order(_req())


def test_resend_grace_is_set_like_a_real_broker():
    assert _broker().resend_grace_seconds > 0


def test_client_order_id_mapping_is_deterministic_and_compact():
    a = ccxt_cl_ord_id("cid-abc")
    assert a == ccxt_cl_ord_id("cid-abc") and a.isalnum() and len(a) <= 24
    assert a != ccxt_cl_ord_id("cid-xyz")


def test_profiles_match_verified_facts():
    assert EXCHANGE_PROFILES["coinbase"].honors_client_order_id is False
    assert EXCHANGE_PROFILES["coinbase"].supports_post_only is True
    assert EXCHANGE_PROFILES["bitstamp"].honors_client_order_id is True
    assert EXCHANGE_PROFILES["bitstamp"].supports_post_only is False
    assert EXCHANGE_PROFILES["bitstamp"].has_fetch_closed_orders is False


# ---- failure handling -------------------------------------------------------------------------
def test_ambiguous_error_becomes_timeout_not_silent_retry():
    ex = FakeExchange()
    ex.raise_on_create = NetworkError("connection reset")
    with pytest.raises(BrokerTimeout):
        _broker(ex).submit_order(_req())


def test_definite_rejection_raises_not_returns():
    ex = FakeExchange()
    ex.raise_on_create = InsufficientFunds("no funds")
    with pytest.raises(BrokerError) as ei:
        _broker(ex).submit_order(_req())
    assert not isinstance(ei.value, BrokerTimeout)


def test_no_naked_short():
    with pytest.raises(BrokerError):
        _broker().submit_order(_req(side=Side.SELL, qty="1.0"))  # holds only 0.5


# ---- accounting -------------------------------------------------------------------------------
def test_cash_booked_in_chf():
    assert _broker(fx=Decimal("0.90")).get_cash() == Decimal("900.00")


def test_positions_are_held_base_assets():
    assert _broker().get_positions() == {"BTC/USD": Decimal("0.5")}


def test_fills_carry_currency_and_fx_and_utc():
    b = _broker(fx=Decimal("0.90"))
    b.submit_order(_req())
    f = b.fills_since("cid-abc")[0]
    assert f.currency == "USD" and f.fx_to_chf == Decimal("0.90")
    assert f.ts.tzinfo is not None and f.fee == Decimal("1.6") and f.price == Decimal("50000.00")


# ---- per-exchange profile behaviour -----------------------------------------------------------
def test_coinbase_ignores_our_id_but_reconciles_via_stored_exchange_id():
    # coinbase profile: honors=False. We must NOT rely on our id; reconcile via the id read back.
    b = _broker(FakeExchange("coinbase", honors=False), profile=EXCHANGE_PROFILES["coinbase"])
    o = b.submit_order(_req())
    assert o.status == OrderStatus.FILLED and o.broker_order_id == "EX-1"
    again = b.get_order("cid-abc")                      # uses the stored exchange order id
    assert again is not None and again.broker_order_id == "EX-1"


def test_coinbase_unknown_after_restart_cannot_be_found_by_our_id():
    # Documents the limitation: with the in-process map gone and no fetch-by-client-id, our id alone
    # cannot locate a coinbase order. The engine must persist broker_order_id for cross-restart reconcile.
    b = _broker(FakeExchange("coinbase", honors=False), profile=EXCHANGE_PROFILES["coinbase"])
    b.submit_order(_req())
    b._cid_map.clear()                                  # simulate a fresh process
    assert b.get_order("cid-abc") is None


def test_bitstamp_reconciles_by_client_id_after_restart():
    # bitstamp honours our id AND can fetch_order by it -> reconcile survives a restart.
    b = _broker(FakeExchange("bitstamp", honors=True), profile=EXCHANGE_PROFILES["bitstamp"])
    b.submit_order(_req())
    b._cid_map.clear()
    again = b.get_order("cid-abc")
    assert again is not None and again.broker_order_id == "EX-1"


def test_bitstamp_refuses_post_only_instead_of_dropping_it():
    b = _broker(FakeExchange("bitstamp", honors=True), profile=EXCHANGE_PROFILES["bitstamp"])
    with pytest.raises(BrokerError):
        b.submit_order(_req(post_only=True))
