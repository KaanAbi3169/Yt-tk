"""PROPOSAL / SKELETON — multi-exchange spot broker on top of CCXT.

Status: a design sketch for owner review. It is NOT wired into the engine, NOT referenced by the
CLI, and refuses to trade unless explicitly enabled (mirrors the KRAKEN_PRIVATE_ENABLED gate).
For Kraken, the hand-written `kraken.py` adapter stays the primary path; CCXT is only a route to
*additional* spot exchanges without re-implementing each one's signing.

Design centres on the engine's reconcile contract (ats/execution/engine.py:reconcile_order):
  * get_order(cid) -> None means "the broker has PROVABLY never seen this order". The engine will,
    after resend_grace_seconds, close such an order locally and free the reservation. So None must
    only ever be returned after a conclusive, successful lookup. Where we cannot determine the fate
    of an order (network error, or an exchange with no way to look it up by our id), we RAISE
    BrokerTimeout/BrokerError instead — the engine then keeps it UNKNOWN and never double-orders.
  * resend_grace_seconds is only honest if the order is GUARANTEED dead on the exchange after it.
    We therefore send a hard expiry (timeInForce=GTD + end_time = now + order_deadline_s) with every
    order; an exchange that cannot express a hard expiry is refused (supports_order_expiry=False).

Other safety the wrapper keeps (and does NOT delegate to CCXT): ambiguous errors -> BrokerTimeout
(never a silent retry or an Exception returned as a value); Decimal everywhere (ccxt floats ->
D(str(x))); UTC timestamps; CHF accounting via a REQUIRED fx_fn; spot only (market['spot'] enforced,
SELL capped at the free base balance, no futures paths).

Per-exchange facts were read from ccxt 4.5.95 source and are in EXCHANGE_PROFILES. Re-verify on any
upgrade. See docs/CCXT_EXCHANGES.md and docs/BROKER_INTEGRATION.md (owner-gated final wiring).
"""
from __future__ import annotations

import hashlib
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from ats.core.clock import Clock
from ats.core.money import D
from ats.core.types import (BrokerOrder, DataOrigin, Fill, OrderRequest, OrderStatus, Side)
from ats.clients.broker import BrokerClient, BrokerError, BrokerTimeout

# CCXT exception class names whose occurrence DURING a lookup/cancel means the order's state is
# undetermined -> raise BrokerTimeout (never conclude "never seen"). NOTE: ExchangeError is the base
# of almost every ccxt error, so it is deliberately NOT here — only genuinely transient classes are.
_AMBIGUOUS = {"NetworkError", "RequestTimeout", "ExchangeNotAvailable", "DDoSProtection",
              "RateLimitExceeded", "OnMaintenance"}
# On submit, a definite, safe rejection (order provably did NOT rest) -> BrokerError, not Timeout.
_REJECTED = {"InsufficientFunds", "InvalidOrder", "BadRequest", "ArgumentsRequired",
             "BadSymbol", "PermissionDenied", "AuthenticationError"}

_STATUS = {"open": OrderStatus.ACCEPTED, "closed": OrderStatus.FILLED,
           "canceled": OrderStatus.CANCELED, "cancelled": OrderStatus.CANCELED,
           "expired": OrderStatus.EXPIRED, "rejected": OrderStatus.REJECTED}


@dataclass(frozen=True)
class ExchangeProfile:
    """Per-exchange facts the unified CCXT layer still leaks. Verified against ccxt 4.5.95."""
    honors_client_order_id: bool    # does create_order send OUR clientOrderId (vs generating its own)?
    fetch_order_by_client_id: bool  # can fetch_order look an order up by client_order_id?
    has_fetch_closed_orders: bool   # is fetch_closed_orders supported?
    supports_post_only: bool        # is a maker-only order supported at all?
    supports_order_expiry: bool     # can a hard server-side expiry (GTD+end_time) be set?
    notes: str = ""


# Facts read from ccxt 4.5.95 source — NOT guessed. Re-verify on upgrade.
EXCHANGE_PROFILES: dict[str, ExchangeProfile] = {
    "coinbase": ExchangeProfile(
        honors_client_order_id=False,   # create_order overwrites with '<brokerId>-'+uuid()
        fetch_order_by_client_id=False,  # fetch_order takes the exchange order id only
        has_fetch_closed_orders=True,
        supports_post_only=True,         # has['createPostOnlyOrder']; but 'PO' and 'GTD' are exclusive
        supports_order_expiry=True,      # timeInForce='GTD' + end_time (ISO8601 Z)
        notes="Advanced Trade. precisionMode=SIGNIFICANT_DIGITS. Ignores our client id, so an order "
              "whose submit timed out cannot be reconciled by our id -> stays UNKNOWN (raise).",
    ),
    "bitstamp": ExchangeProfile(
        honors_client_order_id=True,
        fetch_order_by_client_id=True,
        has_fetch_closed_orders=False,  # has['fetchClosedOrders'] is None
        supports_post_only=False,
        supports_order_expiry=False,    # no unified GTD/expiry -> refused by this skeleton (unsafe)
        notes="Honors + can fetch_order by client_order_id (reconcile survives a restart), but cannot "
              "express a hard expiry, so this skeleton refuses it until a safe deadline path exists.",
    ),
}
_DEFAULT_PROFILE = ExchangeProfile(False, False, False, False, False, "unprofiled — refused")


def ccxt_cl_ord_id(client_order_id: str) -> str:
    """Our client_order_id -> a compact, exchange-safe clientOrderId (alphanumeric, <=24).
    Deterministic, so reconcile finds the same order ON EXCHANGES THAT HONOUR IT."""
    return hashlib.sha256(client_order_id.encode()).hexdigest()[:24]


def _exc_names(e: BaseException) -> set[str]:
    return {c.__name__ for c in type(e).__mro__}


class CcxtBroker(BrokerClient):
    """BrokerClient over a CCXT exchange instance (spot only). Inject a fake in tests; use
    `from_config` for the real, ccxt-backed instance."""

    origin = DataOrigin.LIVE

    def __init__(self, exchange, universe: list[str], *, clock: Clock, fx_fn,
                 cash_currencies: tuple[str, ...] = ("USD",), currency_fn=None,
                 enabled: bool = False, order_deadline_s: int = 30, deadline_margin_s: int = 15,
                 client_id_param: str = "clientOrderId", profile: ExchangeProfile | None = None):
        if fx_fn is None:   # never silently book a foreign currency 1:1 as CHF
            raise ValueError("fx_fn is required (quote/cash currency -> CHF)")
        self.api = exchange
        self.universe = list(universe)
        self.clock = clock
        self.fx_fn = fx_fn
        self.cash_currencies = cash_currencies
        self.currency_fn = currency_fn or (lambda s: s.split("/")[-1])
        self.enabled = enabled
        self.order_deadline_s = order_deadline_s
        self.client_id_param = client_id_param
        self.profile = profile or EXCHANGE_PROFILES.get(getattr(exchange, "id", ""), _DEFAULT_PROFILE)
        # Honest only because submit sends a hard expiry at order_deadline_s (see submit_order).
        self.resend_grace_seconds = float(order_deadline_s + deadline_margin_s)
        self._markets = None
        # our client_order_id -> {"order_id","symbol","cid"}; in-process reconcile for exchanges that
        # do not honour our id. Across a restart this is empty — see get_order's raise behaviour.
        self._cid_map: dict[str, dict] = {}

    # ----- construction (the only part that needs the ccxt dependency) --------------------------
    @classmethod
    def from_config(cls, config: dict, **kwargs) -> "CcxtBroker":
        try:
            import ccxt
        except ImportError as e:
            raise BrokerError("ccxt not installed — `pip install ccxt` to use CcxtBroker") from e
        if "exchange" not in config:
            raise BrokerError("config needs an 'exchange' name")
        exchange_cls = getattr(ccxt, config["exchange"], None)
        if exchange_cls is None:
            raise BrokerError(f"unknown ccxt exchange '{config['exchange']}'")
        params: dict = {"enableRateLimit": True, "options": {"defaultType": "spot"}}
        if config.get("api_key"):
            if not config.get("secret"):
                raise BrokerError("api_key given without secret")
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

    def _market(self, symbol: str) -> dict:
        m = self._markets_cache().get(symbol)
        if m is None:
            raise BrokerError(f"{symbol} not listed on {getattr(self.api, 'id', '?')}")
        if m.get("spot") is not True:   # spot only — never a swap/margin/futures market
            raise BrokerError(f"{symbol} is not a spot market")
        return m

    def _free_base(self, symbol: str) -> Decimal:
        base = self._market(symbol).get("base") or symbol.split("/")[0]
        free = self.api.fetch_balance().get("free", {})
        return D(str(free.get(base, 0) or 0))

    def _normalize(self, symbol: str, side: Side, qty: Decimal, price: Decimal) -> tuple[Decimal, Decimal]:
        self._market(symbol)  # spot check
        nqty = D(str(self.api.amount_to_precision(symbol, float(qty))))
        nprice = D(str(self.api.price_to_precision(symbol, float(price))))
        # precision rounding must never breach the risk-approved limit: a BUY rounded ABOVE the limit
        # or a SELL rounded BELOW it is refused (ccxt price_to_precision rounds, it does not truncate).
        if side == Side.BUY and nprice > price:
            raise BrokerError(f"{symbol}: rounded price {nprice} exceeds BUY limit {price}")
        if side == Side.SELL and nprice < price:
            raise BrokerError(f"{symbol}: rounded price {nprice} below SELL limit {price}")
        limits = (self._market(symbol).get("limits") or {})
        amin = (limits.get("amount") or {}).get("min")
        cmin = (limits.get("cost") or {}).get("min")
        if amin is not None and nqty < D(str(amin)):
            raise BrokerError(f"{symbol}: qty {nqty} below minimum {amin}")
        if cmin is not None and nqty * nprice < D(str(cmin)):
            raise BrokerError(f"{symbol}: notional below minimum {cmin}")
        return nqty, nprice

    def _order_from_ccxt(self, cid: str, o: dict, fallback: OrderRequest | None = None) -> BrokerOrder:
        raw = (o.get("status") or "").lower()
        status = _STATUS.get(raw, OrderStatus.UNKNOWN)
        filled = D(str(o.get("filled") or 0))
        if status == OrderStatus.ACCEPTED and filled > 0:
            status = OrderStatus.PARTIALLY_FILLED
        raw_side = o.get("side")
        side = Side.BUY if raw_side == "buy" else Side.SELL if raw_side == "sell" \
            else (fallback.side if fallback else None)
        if side is None:
            raise ValueError("order side missing and no fallback")
        amount = o.get("amount")
        qty = D(str(amount)) if amount is not None else (D(fallback.qty) if fallback else None)
        active = (OrderStatus.ACCEPTED, OrderStatus.PARTIALLY_FILLED, OrderStatus.FILLED)
        if qty is None or (status in active and o.get("filled") is None):
            # a missing 'filled' on a live order could hide a partial fill -> do not assume 0
            raise ValueError("order quantity/filled missing for an active order")
        avg, ts = o.get("average"), o.get("timestamp")
        return BrokerOrder(
            client_order_id=cid,
            broker_order_id=str(o.get("id")) if o.get("id") is not None else None,
            symbol=o.get("symbol") or (fallback.symbol if fallback else None),
            side=side, qty=qty, filled_qty=filled,
            avg_fill_price=D(str(avg)) if avg is not None else None, status=status,
            fees=D(str(((o.get("fee") or {}).get("cost")) or 0)),
            updated_at=datetime.fromtimestamp(ts / 1000, tz=timezone.utc) if ts else self.clock.now())

    def _remember(self, our_id: str, o: dict) -> None:
        if isinstance(o, dict) and o.get("id") is not None:
            self._cid_map[our_id] = {"order_id": str(o["id"]), "symbol": o.get("symbol"),
                                     "cid": o.get("clientOrderId")}

    def _find(self, cid: str) -> dict | None:
        """Reconcile by OUR id. Returns the order dict, or None ONLY after a conclusive successful
        lookup proving the exchange never saw it. RAISES BrokerTimeout when the fate is undetermined
        (transient error, or no reliable way to look the order up) — so the engine keeps it UNKNOWN
        and never double-orders."""
        mapped = self._cid_map.get(cid)
        if mapped:  # we hold the exchange order id (this process submitted it) — the reliable path
            try:
                o = self.api.fetch_order(mapped["order_id"], mapped.get("symbol"))
            except Exception as e:  # noqa: BLE001
                raise BrokerTimeout(f"lookup of {mapped['order_id']} failed: {type(e).__name__}") from None
            if o is None:   # we KNOW this order exists; a None here is undetermined, not 'never seen'
                raise BrokerTimeout(f"fetch_order returned nothing for {mapped['order_id']}")
            return o
        clid = ccxt_cl_ord_id(cid)
        if self.profile.fetch_order_by_client_id:
            try:
                o = self.api.fetch_order(None, None, {self.client_id_param: clid})
            except Exception as e:  # noqa: BLE001
                if "OrderNotFound" in _exc_names(e):
                    return None   # exchange supports lookup by our id and reports none -> conclusive
                raise BrokerTimeout(f"client-id lookup failed: {type(e).__name__}") from None
            if o is None:   # a bare None is not the OrderNotFound signal -> undetermined
                raise BrokerTimeout("client-id lookup returned nothing")
            return o
        if self.profile.honors_client_order_id:  # scan open (+closed) and match our id on the order
            fetchers = ["fetch_open_orders"] + (["fetch_closed_orders"]
                                                if self.profile.has_fetch_closed_orders else [])
            for fetch in fetchers:
                fn = getattr(self.api, fetch, None)
                if fn is None:
                    continue
                for sym in self.universe:
                    try:
                        orders = fn(sym)
                    except Exception as e:  # noqa: BLE001 — a failed read leaves the fate unknown
                        raise BrokerTimeout(f"{fetch}({sym}) failed: {type(e).__name__}") from None
                    for o in orders:
                        got = o.get("clientOrderId") or (o.get("info") or {}).get("client_order_id")
                        if got == clid:
                            return o
            if self.profile.has_fetch_closed_orders:
                return None  # open+closed scanned successfully, no match -> conclusively absent
            # open-only scan cannot see a filled/gone order -> cannot prove absence
            raise BrokerTimeout(f"{getattr(self.api, 'id', '?')}: open-only scan cannot prove {cid} absent")
        # no stored id, no by-client-id lookup, exchange ignores our id -> cannot determine
        raise BrokerTimeout(f"{getattr(self.api, 'id', '?')}: order {cid} not reconcilable by our id")

    # ----- BrokerClient contract ----------------------------------------------------------------
    def is_healthy(self) -> bool:
        try:
            # has['fetchStatus'] is None on coinbase/bitstamp; hasattr is always True via the base
            # class and would raise NotSupported -> check the capability, assume healthy if absent.
            if not (getattr(self.api, "has", {}) or {}).get("fetchStatus"):
                return True
            return self.api.fetch_status().get("status", "ok") in ("ok", None)
        except Exception:  # noqa: BLE001
            return False

    def _expiry_params(self) -> dict:
        exp = self.clock.now() + timedelta(seconds=self.order_deadline_s)
        end_time = exp.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.") \
            + f"{exp.microsecond // 1000:03d}Z"
        return {"timeInForce": "GTD", "end_time": end_time}

    def submit_order(self, req: OrderRequest) -> BrokerOrder:
        if not self.enabled:
            raise BrokerError("CcxtBroker trading is disabled (proposal/not wired)")
        if req.order_type != "limit" or req.limit_price is None:
            raise BrokerError("CcxtBroker accepts limit orders only (no unbounded market orders)")
        if req.symbol not in self.universe:
            # the reconcile scan only covers the universe; an off-universe order could later be
            # mis-reported as 'never seen' -> refuse it up front
            raise BrokerError(f"{req.symbol} not in configured universe")
        if not self.profile.supports_order_expiry:
            # without a guaranteed server-side expiry, resend_grace_seconds would be a false promise
            raise BrokerError(f"{getattr(self.api, 'id', '?')}: no hard order expiry — unsafe, refused")
        if req.post_only:
            # post-only ('PO') and a hard GTD expiry are mutually exclusive on Coinbase; a maker-only
            # entry without a deadline is not supported safely yet in this skeleton
            raise BrokerError("post-only together with a hard deadline is not supported yet")
        qty, price = self._normalize(req.symbol, req.side, D(req.qty), D(req.limit_price))
        if req.side == Side.SELL and qty > self._free_base(req.symbol):
            raise BrokerError("insufficient free balance – short selling not permitted")
        params = dict(self._expiry_params())
        if self.profile.honors_client_order_id:
            params[self.client_id_param] = ccxt_cl_ord_id(req.client_order_id)
        side = "buy" if req.side == Side.BUY else "sell"
        try:
            resp = self.api.create_order(req.symbol, "limit", side, float(qty), float(price), params)
        except Exception as e:  # noqa: BLE001
            names = _exc_names(e)
            if (names & _REJECTED) and not (names & _AMBIGUOUS):
                raise BrokerError(f"order rejected: {type(e).__name__}: {e}") from None
            raise BrokerTimeout(f"create_order ambiguous: {type(e).__name__}: {e}") from None
        if not isinstance(resp, dict) or resp.get("id") is None:
            raise BrokerTimeout("order submitted but response unusable – reconcile")
        self._remember(req.client_order_id, resp)
        try:
            return self._order_from_ccxt(req.client_order_id, resp, fallback=req)
        except Exception as e:  # noqa: BLE001 — order IS live; never surface a raw parse error
            raise BrokerTimeout(f"order live but response unparsable: {type(e).__name__}") from None

    def get_order(self, client_order_id: str) -> BrokerOrder | None:
        o = self._find(client_order_id)   # may raise BrokerTimeout (engine keeps it UNKNOWN)
        if o is None:
            return None                    # conclusively never seen
        if not o:                          # empty payload is not proof of absence
            raise BrokerTimeout(f"empty order payload for {client_order_id}")
        try:
            return self._order_from_ccxt(client_order_id, o)
        except BrokerError:
            raise
        except Exception as e:  # noqa: BLE001 — never report a present order as 'never seen'
            raise BrokerTimeout(f"order present but unparsable: {type(e).__name__}") from None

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
        try:
            return self._order_from_ccxt(client_order_id, self._find(client_order_id) or found)
        except BrokerError:
            raise
        except Exception as e:  # noqa: BLE001 — cancel succeeded; never surface a raw parse error
            raise BrokerTimeout(f"cancelled but response unparsable: {type(e).__name__}") from None

    def get_positions(self) -> dict[str, Decimal]:
        """Spot positions = held base-asset TOTAL balances (the engine tracks reservations itself)."""
        totals = self.api.fetch_balance().get("total", {})
        out: dict[str, Decimal] = {}
        for sym in self.universe:
            base = self._market(sym).get("base") or sym.split("/")[0]
            qty = D(str(totals.get(base, 0) or 0))
            if qty != 0:
                out[sym] = qty
        return out

    def get_cash(self) -> Decimal:
        """TOTAL cash across the configured quote currencies, booked in CHF via fx_fn (the engine
        subtracts its own reservations, so use total — not free — to avoid double-counting)."""
        totals = self.api.fetch_balance().get("total", {})
        return sum((D(str(totals.get(c, 0) or 0)) * self.fx_fn(c) for c in self.cash_currencies),
                   Decimal(0))

    def fills_since(self, client_order_id: str) -> list[Fill]:
        """Fills for our order, each booked in its QUOTE currency with the fx rate used (tax)."""
        order = self._find(client_order_id)
        if order is None:
            return []
        symbol, oid = order.get("symbol"), str(order.get("id"))
        market = self._market(symbol)
        quote, base = market.get("quote"), market.get("base")
        since = order.get("timestamp")
        try:
            trades = self.api.fetch_my_trades(symbol, since)   # pagination: a very long history may
        except Exception as e:  # noqa: BLE001 — losing fills silently would corrupt accounting
            if _exc_names(e) & _AMBIGUOUS:                      # need repeated since-windowed calls
                raise BrokerTimeout(f"fetch_my_trades failed: {type(e).__name__}") from None
            raise BrokerError(f"fetch_my_trades failed: {type(e).__name__}") from None
        fills: list[Fill] = []
        for t in trades:
            if str(t.get("order")) != oid:
                continue
            if t.get("price") is None or t.get("amount") is None:
                raise BrokerError(f"fill for {oid} missing price/amount – cannot book")
            if t.get("side") not in ("buy", "sell"):   # never silently book an unknown side as SELL
                raise BrokerError(f"fill for {oid}: unknown side {t.get('side')!r}")
            price = D(str(t["price"]))
            fee_info = t.get("fee") or {}
            fee = D(str(fee_info.get("cost") or 0))
            fee_ccy = fee_info.get("currency")
            if fee > 0 and fee_ccy is None:
                raise BrokerError(f"fill for {oid}: fee without currency – cannot book")
            if fee_ccy == base:          # fee charged in base -> convert to quote at the fill price
                fee = fee * price
            elif fee_ccy not in (None, quote):
                raise BrokerError(f"fee currency {fee_ccy} is neither base nor quote of {symbol}")
            ts = t.get("timestamp")
            fills.append(Fill(
                client_order_id=client_order_id, symbol=symbol,
                side=Side.BUY if t["side"] == "buy" else Side.SELL,
                qty=D(str(t["amount"])), price=price, fee=fee,
                ts=datetime.fromtimestamp(ts / 1000, tz=timezone.utc) if ts else self.clock.now(),
                exec_id=str(t.get("id") or ""), currency=quote, fx_to_chf=self.fx_fn(quote)))
        return fills
