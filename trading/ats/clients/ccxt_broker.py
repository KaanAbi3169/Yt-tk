"""PROPOSAL / SKELETON — multi-exchange spot broker on top of CCXT.

Status: a design sketch for owner review. It is NOT wired into the engine, NOT referenced by
the CLI, and refuses to trade unless explicitly enabled (mirrors the KRAKEN_PRIVATE_ENABLED gate).
For Kraken, the hand-written `kraken.py` adapter stays the primary path; CCXT is only a route to
*additional* spot exchanges without re-implementing each one's signing.

What this skeleton deliberately keeps from the safety core (and does NOT delegate to CCXT):
  * Idempotency: our client_order_id is mapped to an exchange clientOrderId and sent on every order;
    reconcile looks orders up by THAT id (open then closed) instead of blindly resending.
  * Ambiguity → UNKNOWN: a network/unavailable error after submit raises BrokerTimeout, never a
    silent retry (CCXT gives transport, not execution safety — Knight-Capital-class risk lives here).
  * Structured errors are RAISED, never returned as a value (AutoTrader's ccxt broker returns the
    Exception object as if it were an order — that is the anti-pattern this wrapper exists to avoid).
  * Decimal everywhere (CCXT returns float → D(str(x))), UTC timestamps, CHF accounting via fx_fn.
  * Spot only: no futures/positions/funding, no naked shorts (SELL is capped at the held base asset).

Per-exchange specifics are marked `TODO(exchange)` — the clientOrderId param key, postOnly flag and
precision/tick handling leak per exchange and MUST be verified against each target before real money.
See docs/BROKER_INTEGRATION.md for the owner-gated last wiring step.
"""
from __future__ import annotations

import hashlib
import time
from datetime import datetime, timezone
from decimal import Decimal

from ats.core.clock import Clock
from ats.core.money import D
from ats.core.types import (BrokerOrder, DataOrigin, Fill, OrderRequest, OrderStatus, Side)
from ats.clients.broker import BrokerClient, BrokerError, BrokerTimeout

# CCXT exception class names that mean "the order's fate is UNKNOWN — reconcile, never resend blindly".
# Matched by class-name walk so this module imports without ccxt installed.
_AMBIGUOUS = {"NetworkError", "RequestTimeout", "ExchangeNotAvailable", "DDoSProtection",
              "RateLimitExceeded", "ExchangeError"}
# CCXT exceptions that are a definite, safe rejection (the order provably did NOT rest).
_REJECTED = {"InsufficientFunds", "InvalidOrder", "BadRequest", "ArgumentsRequired", "OrderNotFound"}

# CCXT -> native order status
_STATUS = {"open": OrderStatus.ACCEPTED, "closed": OrderStatus.FILLED,
           "canceled": OrderStatus.CANCELED, "cancelled": OrderStatus.CANCELED,
           "expired": OrderStatus.EXPIRED, "rejected": OrderStatus.REJECTED}


def ccxt_cl_ord_id(client_order_id: str) -> str:
    """Map our client_order_id to a compact, exchange-safe clientOrderId (alphanumeric, <=24).
    Deterministic, so reconcile after a timeout finds the same order. (Kraken uses the analogous
    kraken_cl_ord_id; the length/charset limit is exchange-specific — TODO(exchange) verify.)"""
    return hashlib.sha256(client_order_id.encode()).hexdigest()[:24]


def _exc_names(e: BaseException) -> set[str]:
    return {c.__name__ for c in type(e).__mro__}


class CcxtBroker(BrokerClient):
    """BrokerClient over a CCXT exchange instance (spot only). Construct with a ready exchange
    (inject a fake in tests); use `from_config` for the real, ccxt-backed instance."""

    origin = DataOrigin.LIVE

    def __init__(self, exchange, universe: list[str], *, clock: Clock,
                 cash_currencies: tuple[str, ...] = ("USD",), fx_fn=None, currency_fn=None,
                 enabled: bool = False, order_deadline_s: int = 30, deadline_margin_s: int = 15,
                 client_id_param: str = "clientOrderId"):
        """exchange: a ccxt.Exchange (or compatible fake). universe: symbols we trade, in the
        exchange's own notation (e.g. "BTC/USD"). fx_fn(currency)->Decimal converts a quote/cash
        currency to CHF; currency_fn(symbol)->str gives a symbol's quote currency (default: the part
        after '/'). enabled MUST be set True by the owner to place real orders."""
        self.api = exchange
        self.universe = list(universe)
        self.clock = clock
        self.cash_currencies = cash_currencies
        self.fx_fn = fx_fn or (lambda c: Decimal(1))
        self.currency_fn = currency_fn or (lambda s: s.split("/")[-1])
        self.enabled = enabled
        self.client_id_param = client_id_param
        # Same contract as Kraken: an UNKNOWN order may be reconciled but never resent before this.
        self.resend_grace_seconds = float(order_deadline_s + deadline_margin_s)
        self._markets = None

    # ----- construction (the only part that needs the ccxt dependency) --------------------------
    @classmethod
    def from_config(cls, config: dict, **kwargs) -> "CcxtBroker":
        """Build a real CCXT-backed broker. config: {exchange, api_key?, secret?, password?,
        sandbox?}. Keys are trading-only (no withdrawal) — same rule as every real adapter here."""
        try:
            import ccxt  # lazy: this module must import even where ccxt isn't installed
        except ImportError as e:
            raise BrokerError("ccxt not installed — `pip install ccxt` to use CcxtBroker") from e
        exchange_cls = getattr(ccxt, config["exchange"], None)
        if exchange_cls is None:
            raise BrokerError(f"unknown ccxt exchange '{config['exchange']}'")
        params = {"enableRateLimit": True}  # CCXT's own limiter; mirror Kraken's explicit counter if needed
        if config.get("api_key"):
            params.update(apiKey=config["api_key"], secret=config["secret"],
                          password=config.get("password"))
        api = exchange_cls({k: v for k, v in params.items() if v is not None})
        if config.get("sandbox"):
            api.set_sandbox_mode(True)
        api.load_markets()
        return cls(api, **kwargs)

    # ----- helpers ------------------------------------------------------------------------------
    def _markets_cache(self) -> dict:
        if self._markets is None:
            self._markets = getattr(self.api, "markets", None) or self.api.load_markets()
        return self._markets

    def _base_asset(self, symbol: str) -> str:
        m = self._markets_cache().get(symbol)
        return (m or {}).get("base") or symbol.split("/")[0]

    def _normalize(self, symbol: str, qty: Decimal, price: Decimal) -> tuple[Decimal, Decimal]:
        """Round qty/price to the exchange's precision and enforce min size/notional, rounding
        quantity DOWN (never round risk up). Precision/tick handling leaks per exchange —
        TODO(exchange): verify against the live market before real money."""
        qty = D(str(self.api.amount_to_precision(symbol, float(qty))))
        price = D(str(self.api.price_to_precision(symbol, float(price))))
        limits = (self._markets_cache().get(symbol, {}) or {}).get("limits", {})
        amin = (limits.get("amount") or {}).get("min")
        cmin = (limits.get("cost") or {}).get("min")
        if amin is not None and qty < D(str(amin)):
            raise BrokerError(f"{symbol}: qty {qty} below minimum {amin}")
        if cmin is not None and qty * price < D(str(cmin)):
            raise BrokerError(f"{symbol}: notional below minimum {cmin}")
        return qty, price

    def _order_from_ccxt(self, cid: str, o: dict) -> BrokerOrder:
        status = _STATUS.get((o.get("status") or "").lower(), OrderStatus.UNKNOWN)
        filled = D(str(o.get("filled") or 0))
        avg = o.get("average")
        ts = o.get("timestamp")
        return BrokerOrder(
            client_order_id=cid,
            broker_order_id=str(o.get("id")) if o.get("id") is not None else None,
            symbol=o.get("symbol"),
            side=Side.BUY if (o.get("side") == "buy") else Side.SELL,
            qty=D(str(o.get("amount") or 0)),
            filled_qty=filled,
            avg_fill_price=D(str(avg)) if avg is not None else None,
            status=status,
            fees=D(str(((o.get("fee") or {}).get("cost")) or 0)),
            updated_at=datetime.fromtimestamp(ts / 1000, tz=timezone.utc) if ts else self.clock.now(),
        )

    def _find(self, cid: str) -> dict | None:
        """Reconcile by OUR id: scan open then closed orders for a matching clientOrderId.
        (Fast-path fetch_order by clientOrderId is exchange-specific — TODO(exchange).)"""
        clid = ccxt_cl_ord_id(cid)
        for fetch in ("fetch_open_orders", "fetch_closed_orders"):
            fn = getattr(self.api, fetch, None)
            if fn is None:
                continue
            for sym in self.universe:
                try:
                    for o in fn(sym):
                        got = o.get("clientOrderId") or (o.get("info") or {}).get("clientOrderId")
                        if got == clid:
                            return o
                except Exception as e:  # noqa: BLE001 — a reconcile read failing is non-fatal; try the rest
                    if _exc_names(e) & _AMBIGUOUS:
                        time.sleep(1)
                        continue
                    raise
        return None

    # ----- BrokerClient contract ----------------------------------------------------------------
    def is_healthy(self) -> bool:
        try:
            return bool(self.api.fetch_status().get("status", "ok") in ("ok", None)) \
                if hasattr(self.api, "fetch_status") else True
        except Exception:  # noqa: BLE001
            return False

    def submit_order(self, req: OrderRequest) -> BrokerOrder:
        if not self.enabled:
            raise BrokerError("CcxtBroker trading is disabled (proposal/not wired)")
        if req.order_type != "limit" or req.limit_price is None:
            raise BrokerError("CcxtBroker accepts limit orders only (no unbounded market orders)")
        qty, price = self._normalize(req.symbol, D(req.qty), D(req.limit_price))
        if req.side == Side.SELL:  # spot only: never sell more than held (no naked shorts)
            held = self.get_positions().get(req.symbol, Decimal(0))
            if qty > held:
                raise BrokerError("insufficient position – short selling not permitted")
        params = {self.client_id_param: ccxt_cl_ord_id(req.client_order_id)}
        if req.post_only:
            params["postOnly"] = True  # TODO(exchange): some use params={'timeInForce':'PO'}
        side = "buy" if req.side == Side.BUY else "sell"
        try:
            resp = self.api.create_order(req.symbol, "limit", side, float(qty), float(price), params)
        except Exception as e:  # noqa: BLE001
            names = _exc_names(e)
            if names & _REJECTED - _AMBIGUOUS:
                raise BrokerError(f"order rejected: {type(e).__name__}: {e}") from None
            # anything else (network, unavailable, bad JSON) → the order may or may not rest
            raise BrokerTimeout(f"create_order ambiguous: {type(e).__name__}: {e}") from None
        if not isinstance(resp, dict) or resp.get("id") is None:
            raise BrokerTimeout("order submitted but response unusable – reconcile")
        return self._order_from_ccxt(req.client_order_id, resp)

    def get_order(self, client_order_id: str) -> BrokerOrder | None:
        o = self._find(client_order_id)
        return self._order_from_ccxt(client_order_id, o) if o else None

    def cancel_order(self, client_order_id: str) -> BrokerOrder:
        found = self._find(client_order_id)
        if found is None:
            raise BrokerError(f"cannot cancel – order {client_order_id} not found")
        try:
            self.api.cancel_order(found["id"], found.get("symbol"))
        except Exception as e:  # noqa: BLE001
            if _exc_names(e) & _AMBIGUOUS:
                raise BrokerTimeout(f"cancel ambiguous: {type(e).__name__}") from None
            raise BrokerError(f"cancel failed: {e}") from None
        refreshed = self._find(client_order_id)
        return self._order_from_ccxt(client_order_id, refreshed or found)

    def get_positions(self) -> dict[str, Decimal]:
        """Spot positions = held base-asset balances (NOT fetch_positions, which is futures)."""
        bal = self.api.fetch_balance()
        totals = bal.get("total", bal)
        out: dict[str, Decimal] = {}
        for sym in self.universe:
            qty = D(str(totals.get(self._base_asset(sym), 0) or 0))
            if qty != 0:
                out[sym] = qty
        return out

    def get_cash(self) -> Decimal:
        """Free cash across configured quote currencies, booked in CHF via fx_fn."""
        bal = self.api.fetch_balance()
        free = bal.get("free", bal)
        total = Decimal(0)
        for ccy in self.cash_currencies:
            total += D(str(free.get(ccy, 0) or 0)) * self.fx_fn(ccy)
        return total

    def fills_since(self, client_order_id: str) -> list[Fill]:
        """Fills for our order, each booked with its quote currency and the fx rate used (tax)."""
        order = self._find(client_order_id)
        if order is None:
            return []
        symbol, oid = order.get("symbol"), str(order.get("id"))
        try:
            trades = self.api.fetch_my_trades(symbol)
        except Exception as e:  # noqa: BLE001
            if _exc_names(e) & _AMBIGUOUS:
                return []
            raise
        fills: list[Fill] = []
        for t in trades:
            if str(t.get("order")) != oid:
                continue
            ccy = (t.get("fee") or {}).get("currency") or self.currency_fn(symbol)
            ts = t.get("timestamp")
            fills.append(Fill(
                client_order_id=client_order_id, symbol=symbol,
                side=Side.BUY if t.get("side") == "buy" else Side.SELL,
                qty=D(str(t.get("amount") or 0)), price=D(str(t.get("price") or 0)),
                fee=D(str(((t.get("fee") or {}).get("cost")) or 0)),
                ts=datetime.fromtimestamp(ts / 1000, tz=timezone.utc) if ts else self.clock.now(),
                exec_id=str(t.get("id") or ""), currency=ccy, fx_to_chf=self.fx_fn(ccy)))
        return fills
