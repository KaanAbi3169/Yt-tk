"""PROPOSAL / SKELETON — multi-exchange spot broker on top of CCXT.

Status: a design sketch for owner review. It is NOT wired into the engine, NOT referenced by
the CLI, and refuses to trade unless explicitly enabled (mirrors the KRAKEN_PRIVATE_ENABLED gate).
For Kraken, the hand-written `kraken.py` adapter stays the primary path; CCXT is only a route to
*additional* spot exchanges without re-implementing each one's signing.

What this skeleton deliberately keeps from the safety core (and does NOT delegate to CCXT):
  * Idempotency / reconcile-by-our-id — WHERE THE EXCHANGE ALLOWS IT (see EXCHANGE_PROFILES below).
  * Ambiguity -> UNKNOWN: a network/unavailable error after submit raises BrokerTimeout, never a
    silent retry (CCXT gives transport, not execution safety — Knight-Capital-class risk lives here).
  * Structured errors are RAISED, never returned as a value (AutoTrader's ccxt broker returns the
    Exception object as if it were an order — the anti-pattern this wrapper exists to avoid).
  * Decimal everywhere (CCXT returns float -> D(str(x))), UTC timestamps, CHF accounting via fx_fn.
  * Spot only: no futures/positions/funding, no naked shorts (SELL is capped at the held base asset).

Per-exchange facts were read from ccxt 4.5.95 (`describe()['has']` + the create_order/fetch_order/
parse_order/parse_trade source) and are encoded in EXCHANGE_PROFILES. The single most important one:

  COINBASE DOES NOT HONOUR A CALLER-SUPPLIED clientOrderId. ccxt's coinbase.create_order always sets
  client_order_id = '<brokerId>-' + uuid() and ignores params['clientOrderId']. So our deterministic
  id cannot be the reconcile key there: we must read the exchange's own order id (and its generated
  client id) back from the create response and reconcile on THAT. If the create call times out we
  never receive it, so an unknown coinbase order can only be found by a recent-orders scan and must
  never be resent inside resend_grace_seconds. BITSTAMP, by contrast, honours client_order_id and can
  even fetch_order by it. Verify every profile against the live exchange before real money.

See docs/CCXT_EXCHANGES.md for the full per-exchange notes and docs/BROKER_INTEGRATION.md for the
owner-gated last wiring step.
"""
from __future__ import annotations

import hashlib
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal

from ats.core.clock import Clock
from ats.core.money import D
from ats.core.types import (BrokerOrder, DataOrigin, Fill, OrderRequest, OrderStatus, Side)
from ats.clients.broker import BrokerClient, BrokerError, BrokerTimeout

# CCXT exception class names that mean "the order's fate is UNKNOWN — reconcile, never resend blindly".
# Matched by class-name walk so this module imports without ccxt installed.
_AMBIGUOUS = {"NetworkError", "RequestTimeout", "ExchangeNotAvailable", "DDoSProtection",
              "RateLimitExceeded", "ExchangeError", "OnMaintenance"}
# CCXT exceptions that are a definite, safe rejection (the order provably did NOT rest).
_REJECTED = {"InsufficientFunds", "InvalidOrder", "BadRequest", "ArgumentsRequired",
             "BadSymbol", "NotSupported", "PermissionDenied"}

# CCXT -> native order status
_STATUS = {"open": OrderStatus.ACCEPTED, "closed": OrderStatus.FILLED,
           "canceled": OrderStatus.CANCELED, "cancelled": OrderStatus.CANCELED,
           "expired": OrderStatus.EXPIRED, "rejected": OrderStatus.REJECTED}


@dataclass(frozen=True)
class ExchangeProfile:
    """Per-exchange facts that the unified CCXT layer still leaks. Verified against ccxt 4.5.95."""
    honors_client_order_id: bool   # does create_order send OUR clientOrderId (vs generating its own)?
    fetch_order_by_client_id: bool  # can fetch_order look an order up by client_order_id?
    has_fetch_closed_orders: bool   # is fetch_closed_orders supported (else reconcile open-only)?
    supports_post_only: bool        # is a maker-only (post-only) order supported?
    notes: str = ""


# Facts read from ccxt 4.5.95 source — NOT guessed. Re-verify on upgrade.
EXCHANGE_PROFILES: dict[str, ExchangeProfile] = {
    "coinbase": ExchangeProfile(
        honors_client_order_id=False,   # create_order overwrites with '<brokerId>-'+uuid()
        fetch_order_by_client_id=False,  # fetch_order takes the exchange order id only
        has_fetch_closed_orders=True,
        supports_post_only=True,         # has['createPostOnlyOrder']; params={'postOnly':True}
        notes="Advanced Trade. precisionMode=SIGNIFICANT_DIGITS. Reconcile on the order id read "
              "back from the create response; a timed-out create is UNKNOWN with no id -> scan.",
    ),
    "bitstamp": ExchangeProfile(
        honors_client_order_id=True,    # request['client_order_id'] = params client id
        fetch_order_by_client_id=True,
        has_fetch_closed_orders=False,  # has['fetchClosedOrders'] is None -> reconcile open + by-id
        supports_post_only=False,        # no unified post-only; a maker-only guarantee is unavailable
        notes="precisionMode=SIGNIFICANT_DIGITS. No fetch_closed_orders: a filled/gone order is found "
              "via fetch_order(client_order_id); post_only must be refused, not silently dropped.",
    ),
}
# Conservative default for an unprofiled exchange: assume the weakest guarantees.
_DEFAULT_PROFILE = ExchangeProfile(False, False, False, False, "unprofiled — verify before use")


def ccxt_cl_ord_id(client_order_id: str) -> str:
    """Map our client_order_id to a compact, exchange-safe clientOrderId (alphanumeric, <=24).
    Deterministic, so reconcile after a timeout finds the same order ON EXCHANGES THAT HONOUR IT."""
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
                 client_id_param: str = "clientOrderId", profile: ExchangeProfile | None = None):
        self.api = exchange
        self.universe = list(universe)
        self.clock = clock
        self.cash_currencies = cash_currencies
        self.fx_fn = fx_fn or (lambda c: Decimal(1))
        self.currency_fn = currency_fn or (lambda s: s.split("/")[-1])
        self.enabled = enabled
        self.client_id_param = client_id_param
        self.profile = profile or EXCHANGE_PROFILES.get(getattr(exchange, "id", ""), _DEFAULT_PROFILE)
        self.resend_grace_seconds = float(order_deadline_s + deadline_margin_s)
        self._markets = None
        # our client_order_id -> {"order_id": str, "symbol": str, "cid": exchange client id}.
        # Needed for exchanges that do NOT honour our id (e.g. coinbase). In-process only; across a
        # restart the engine must supply the persisted broker_order_id (documented limitation).
        self._cid_map: dict[str, dict] = {}

    # ----- construction (the only part that needs the ccxt dependency) --------------------------
    @classmethod
    def from_config(cls, config: dict, **kwargs) -> "CcxtBroker":
        """Build a real CCXT-backed broker. config: {exchange, api_key?, secret?, password?,
        sandbox?}. Keys are trading-only (no withdrawal) — same rule as every real adapter here."""
        try:
            import ccxt
        except ImportError as e:
            raise BrokerError("ccxt not installed — `pip install ccxt` to use CcxtBroker") from e
        exchange_cls = getattr(ccxt, config["exchange"], None)
        if exchange_cls is None:
            raise BrokerError(f"unknown ccxt exchange '{config['exchange']}'")
        params = {"enableRateLimit": True}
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
        avg, ts = o.get("average"), o.get("timestamp")
        return BrokerOrder(
            client_order_id=cid,
            broker_order_id=str(o.get("id")) if o.get("id") is not None else None,
            symbol=o.get("symbol"), side=Side.BUY if o.get("side") == "buy" else Side.SELL,
            qty=D(str(o.get("amount") or 0)), filled_qty=D(str(o.get("filled") or 0)),
            avg_fill_price=D(str(avg)) if avg is not None else None, status=status,
            fees=D(str(((o.get("fee") or {}).get("cost")) or 0)),
            updated_at=datetime.fromtimestamp(ts / 1000, tz=timezone.utc) if ts else self.clock.now())

    def _remember(self, our_id: str, o: dict) -> None:
        if isinstance(o, dict) and o.get("id") is not None:
            self._cid_map[our_id] = {"order_id": str(o["id"]), "symbol": o.get("symbol"),
                                     "cid": o.get("clientOrderId")}

    def _find(self, cid: str) -> dict | None:
        """Reconcile by OUR id. Order of preference, per the exchange profile:
        1. a stored exchange order id from this process's own submit (always correct);
        2. fetch_order by client_order_id, where the exchange supports it;
        3. scan open (and closed, where supported) orders matching our mapped clientOrderId,
           but only where the exchange HONOURS our id (else the scan cannot match)."""
        mapped = self._cid_map.get(cid)
        if mapped:  # (1) we hold the exchange id — the reliable path
            try:
                return self.api.fetch_order(mapped["order_id"], mapped.get("symbol"))
            except Exception as e:  # noqa: BLE001
                if not (_exc_names(e) & _AMBIGUOUS):
                    raise
        clid = ccxt_cl_ord_id(cid)
        if self.profile.fetch_order_by_client_id:  # (2)
            try:
                return self.api.fetch_order(None, None, {self.client_id_param: clid})
            except Exception as e:  # noqa: BLE001
                if "OrderNotFound" in _exc_names(e):
                    return None
                if not (_exc_names(e) & _AMBIGUOUS):
                    raise
        if self.profile.honors_client_order_id:  # (3) scan — only meaningful if our id is on the order
            fetchers = ["fetch_open_orders"]
            if self.profile.has_fetch_closed_orders:
                fetchers.append("fetch_closed_orders")
            for fetch in fetchers:
                fn = getattr(self.api, fetch, None)
                if fn is None:
                    continue
                for sym in self.universe:
                    try:
                        for o in fn(sym):
                            got = o.get("clientOrderId") or (o.get("info") or {}).get("client_order_id")
                            if got == clid:
                                return o
                    except Exception as e:  # noqa: BLE001
                        if _exc_names(e) & _AMBIGUOUS:
                            time.sleep(1)
                            continue
                        raise
        return None

    # ----- BrokerClient contract ----------------------------------------------------------------
    def is_healthy(self) -> bool:
        try:
            return (self.api.fetch_status().get("status", "ok") in ("ok", None)) \
                if hasattr(self.api, "fetch_status") else True
        except Exception:  # noqa: BLE001
            return False

    def submit_order(self, req: OrderRequest) -> BrokerOrder:
        if not self.enabled:
            raise BrokerError("CcxtBroker trading is disabled (proposal/not wired)")
        if req.order_type != "limit" or req.limit_price is None:
            raise BrokerError("CcxtBroker accepts limit orders only (no unbounded market orders)")
        if req.post_only and not self.profile.supports_post_only:
            # never silently drop a maker-only guarantee — it could take liquidity unexpectedly
            raise BrokerError(f"{getattr(self.api, 'id', '?')}: post-only not supported")
        qty, price = self._normalize(req.symbol, D(req.qty), D(req.limit_price))
        if req.side == Side.SELL:  # spot only: never sell more than held (no naked shorts)
            if qty > self.get_positions().get(req.symbol, Decimal(0)):
                raise BrokerError("insufficient position – short selling not permitted")
        params: dict = {}
        if self.profile.honors_client_order_id:
            params[self.client_id_param] = ccxt_cl_ord_id(req.client_order_id)
        if req.post_only:
            params["postOnly"] = True  # coinbase maps postOnly/post_only; verify per exchange
        side = "buy" if req.side == Side.BUY else "sell"
        try:
            resp = self.api.create_order(req.symbol, "limit", side, float(qty), float(price), params)
        except Exception as e:  # noqa: BLE001
            names = _exc_names(e)
            if (names & _REJECTED) and not (names & {"NetworkError", "RequestTimeout",
                                                     "ExchangeNotAvailable", "OnMaintenance"}):
                raise BrokerError(f"order rejected: {type(e).__name__}: {e}") from None
            raise BrokerTimeout(f"create_order ambiguous: {type(e).__name__}: {e}") from None
        if not isinstance(resp, dict) or resp.get("id") is None:
            raise BrokerTimeout("order submitted but response unusable – reconcile")
        self._remember(req.client_order_id, resp)  # critical for exchanges that ignore our id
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
        return self._order_from_ccxt(client_order_id, self._find(client_order_id) or found)

    def get_positions(self) -> dict[str, Decimal]:
        """Spot positions = held base-asset balances (NOT fetch_positions, which is futures)."""
        totals = self.api.fetch_balance().get("total", {})
        out: dict[str, Decimal] = {}
        for sym in self.universe:
            qty = D(str(totals.get(self._base_asset(sym), 0) or 0))
            if qty != 0:
                out[sym] = qty
        return out

    def get_cash(self) -> Decimal:
        """Free cash across configured quote currencies, booked in CHF via fx_fn."""
        free = self.api.fetch_balance().get("free", {})
        return sum((D(str(free.get(c, 0) or 0)) * self.fx_fn(c) for c in self.cash_currencies),
                   Decimal(0))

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
            if str(t.get("order")) != oid:  # ccxt links a trade to its order via trade['order']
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
