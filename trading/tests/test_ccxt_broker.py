"""Tests for the PROPOSAL CcxtBroker skeleton, driven by a fake CCXT exchange.

These prove the safety wrapper the real money path depends on — WITHOUT installing ccxt:
  * disabled by default (cannot place a real order unless the owner enables it);
  * duplicate-safe client id mapping + reconcile-by-our-id;
  * an ambiguous exchange error after submit becomes BrokerTimeout (UNKNOWN), never a silent retry;
  * a definite rejection RAISES BrokerError (never returns the exception as a value);
  * spot-only: no naked short;
  * Decimal/UTC/CHF mapping of balances and fills.
"""
from datetime import datetime, timezone
from decimal import Decimal

import pytest

from ats.clients.broker import BrokerError, BrokerTimeout
from ats.clients.ccxt_broker import CcxtBroker, ccxt_cl_ord_id
from ats.core.types import OrderRequest, OrderStatus, Side


class _CcxtError(Exception):
    """Base to mimic ccxt.ExchangeError by class NAME (the wrapper matches on name)."""


class NetworkError(_CcxtError):
    pass


class InsufficientFunds(_CcxtError):
    pass


class FixedClock:
    def now(self):
        return datetime(2026, 12, 1, 12, 0, tzinfo=timezone.utc)


class FakeExchange:
    """Minimal stand-in for a ccxt.Exchange (spot)."""

    def __init__(self):
        self.markets = {"BTC/USD": {"base": "BTC", "quote": "USD",
                                    "limits": {"amount": {"min": 0.0001}, "cost": {"min": 5}}}}
        self._orders: list[dict] = []
        self._trades: list[dict] = []
        self.balance = {"free": {"USD": 1000.0, "BTC": 0.5}, "total": {"USD": 1000.0, "BTC": 0.5}}
        self.raise_on_create = None  # set to an exception instance to simulate a failure

    def load_markets(self):
        return self.markets

    def amount_to_precision(self, symbol, amount):
        return f"{amount:.8f}"

    def price_to_precision(self, symbol, price):
        return f"{price:.2f}"

    def create_order(self, symbol, type_, side, amount, price, params):
        if self.raise_on_create is not None:
            raise self.raise_on_create
        o = {"id": "EX-1", "clientOrderId": params["clientOrderId"], "symbol": symbol,
             "side": side, "type": type_, "amount": amount, "filled": amount, "average": price,
             "status": "closed", "fee": {"cost": 1.6, "currency": "USD"},
             "timestamp": 1764590400000}
        self._orders.append(o)
        self._trades.append({"order": "EX-1", "symbol": symbol, "side": side, "amount": amount,
                             "price": price, "fee": {"cost": 1.6, "currency": "USD"},
                             "id": "T-1", "timestamp": 1764590400000})
        return o

    def fetch_open_orders(self, symbol):
        return [o for o in self._orders if o["symbol"] == symbol and o["status"] == "open"]

    def fetch_closed_orders(self, symbol):
        return [o for o in self._orders if o["symbol"] == symbol and o["status"] == "closed"]

    def fetch_balance(self):
        return self.balance

    def fetch_my_trades(self, symbol):
        return [t for t in self._trades if t["symbol"] == symbol]

    def cancel_order(self, oid, symbol=None):
        for o in self._orders:
            if o["id"] == oid:
                o["status"] = "canceled"
        return {"id": oid}


def _broker(enabled=True, fx=Decimal("0.90")):
    return CcxtBroker(FakeExchange(), ["BTC/USD"], clock=FixedClock(),
                      cash_currencies=("USD",), fx_fn=lambda c: fx, enabled=enabled)


def _req(side=Side.BUY, qty="0.01", price="50000"):
    return OrderRequest(client_order_id="cid-abc", symbol="BTC/USD", side=side,
                        qty=Decimal(qty), order_type="limit", limit_price=Decimal(price))


def test_disabled_by_default_refuses_to_trade():
    b = CcxtBroker(FakeExchange(), ["BTC/USD"], clock=FixedClock())  # enabled defaults False
    with pytest.raises(BrokerError):
        b.submit_order(_req())


def test_resend_grace_is_set_like_a_real_broker():
    assert _broker().resend_grace_seconds and _broker().resend_grace_seconds > 0


def test_client_order_id_mapping_is_deterministic_and_compact():
    a, b = ccxt_cl_ord_id("cid-abc"), ccxt_cl_ord_id("cid-abc")
    assert a == b and a.isalnum() and len(a) <= 24 and a != ccxt_cl_ord_id("cid-xyz")


def test_submit_and_reconcile_by_our_id():
    b = _broker()
    o = b.submit_order(_req())
    assert o.status == OrderStatus.FILLED and o.broker_order_id == "EX-1"
    # get_order looks up by OUR client_order_id, not the exchange id
    again = b.get_order("cid-abc")
    assert again is not None and again.client_order_id == "cid-abc"
    assert b.get_order("never-sent") is None


def test_ambiguous_error_becomes_timeout_not_silent_retry():
    b = _broker()
    b.api.raise_on_create = NetworkError("connection reset")
    with pytest.raises(BrokerTimeout):
        b.submit_order(_req())


def test_definite_rejection_raises_not_returns():
    b = _broker()
    b.api.raise_on_create = InsufficientFunds("no funds")
    with pytest.raises(BrokerError):
        b.submit_order(_req())


def test_no_naked_short():
    b = _broker()
    # holding 0.5 BTC; selling 1.0 must be refused
    with pytest.raises(BrokerError):
        b.submit_order(_req(side=Side.SELL, qty="1.0"))


def test_cash_booked_in_chf():
    b = _broker(fx=Decimal("0.90"))
    assert b.get_cash() == Decimal("900.00")  # 1000 USD * 0.90


def test_positions_are_held_base_assets():
    assert _broker().get_positions() == {"BTC/USD": Decimal("0.5")}


def test_fills_carry_currency_and_fx_and_utc():
    b = _broker(fx=Decimal("0.90"))
    b.submit_order(_req())
    fills = b.fills_since("cid-abc")
    assert len(fills) == 1
    f = fills[0]
    assert f.currency == "USD" and f.fx_to_chf == Decimal("0.90")
    assert f.ts.tzinfo is not None and f.fee == Decimal("1.6")
