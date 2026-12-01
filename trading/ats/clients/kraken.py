"""Kraken Spot REST adapter (direct integration of the official API, https://docs.kraken.com).

Why direct and not CCXT (see RESEARCH.md): one exchange, ~15 endpoints, stdlib-only, every
request auditable; signing is verified against Kraken's published test vector; cl_ord_id and
dead-man's-switch are used explicitly. CCXT remains an option for additional crypto venues.

Safety rules implemented here
  * SPOT ONLY: no leverage, no margin, no reduce_only/close params are ever sent.
  * Private endpoints are DISABLED unless KRAKEN_PRIVATE_ENABLED=true AND key+secret exist.
    In this build the live broker additionally requires an owner-approved policy (orchestrator).
  * Order validation against AssetPairs (status, ordermin, costmin, tick_size, lot_decimals)
    BEFORE anything is sent. Prices are rounded in the conservative direction.
  * AddOrder is never blindly retried: a timeout raises BrokerTimeout (state UNKNOWN) and the
    execution engine reconciles via cl_ord_id first (cl_ord_id uniqueness is only enforced among
    OPEN orders at Kraken, so reconciliation is mandatory).
  * REST call counter (tier limits) is tracked client-side; EAPI:Rate limit → backoff.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from decimal import ROUND_CEILING, ROUND_DOWN, ROUND_FLOOR, Decimal

from ats.clients.broker import BrokerClient, BrokerError, BrokerTimeout
from ats.core.money import D
from ats.core.types import BrokerOrder, DataOrigin, Fill, OrderRequest, OrderStatus, Quote, Side

API_URL = "https://api.kraken.com"
USER_AGENT = "ats-trading-system/0.2"

# Kraken Pro spot fee schedule, Tier 1 ($0+ 30-day volume), source: https://www.kraken.com/pro/fees
# (checked 2026-11-30). Overridden by the private TradeVolume endpoint once keys are configured.
DEFAULT_MAKER_FEE = Decimal("0.0040")
DEFAULT_TAKER_FEE = Decimal("0.0080")

# REST call counter per verification tier (docs: Spot REST Rate Limits)
TIER_LIMITS = {"starter": (15, 0.33), "intermediate": (20, 0.5), "pro": (20, 1.0)}
COST_2_METHODS = {"Ledgers", "QueryLedgers", "TradesHistory", "QueryTrades"}
TRADING_METHODS = {"AddOrder", "CancelOrder", "CancelAll", "CancelAllOrdersAfter", "AddOrderBatch", "EditOrder", "AmendOrder"}


class KrakenError(BrokerError):
    def __init__(self, errors: list[str]):
        super().__init__("; ".join(errors))
        self.errors = errors


class KrakenRateLimited(KrakenError):
    pass


class KrakenUnavailable(KrakenError):
    pass


class PrivateApiDisabled(BrokerError):
    pass


class OrderValidationError(BrokerError):
    pass


# --------------------------------------------------------------------------- signing
def kraken_signature(urlpath: str, postdata: str, nonce: str, secret_b64: str) -> str:
    """API-Sign = base64(HMAC-SHA512(base64decode(secret), urlpath + SHA256(nonce + postdata)))."""
    sha = hashlib.sha256((nonce + postdata).encode()).digest()
    mac = hmac.new(base64.b64decode(secret_b64), urlpath.encode() + sha, hashlib.sha512)
    return base64.b64encode(mac.digest()).decode()


class NonceSource:
    """Strictly increasing millisecond nonce, also across fast successive calls."""

    def __init__(self):
        self._last = 0
        self._lock = threading.Lock()

    def next(self) -> str:
        with self._lock:
            n = max(int(time.time() * 1000), self._last + 1)
            self._last = n
            return str(n)


class CallCounter:
    """Client-side model of Kraken's REST call counter (stay below the max, never hit it)."""

    def __init__(self, tier: str = "starter", sleep=time.sleep, clock=time.monotonic):
        self.max, self.decay = TIER_LIMITS[tier]
        self.value, self.t = 0.0, clock()
        self.sleep, self.clock = sleep, clock
        self._lock = threading.Lock()

    def acquire(self, cost: int = 1) -> float:
        with self._lock:
            waited = 0.0
            while True:
                now = self.clock()
                self.value = max(0.0, self.value - (now - self.t) * self.decay)
                self.t = now
                if self.value + cost <= self.max - 1:      # keep one unit headroom
                    self.value += cost
                    return waited
                wait = (self.value + cost - (self.max - 1)) / self.decay
                self.sleep(wait)
                waited += wait


# --------------------------------------------------------------------------- pair metadata
@dataclass(frozen=True)
class PairInfo:
    key: str           # e.g. XXBTZUSD
    altname: str       # XBTUSD
    wsname: str        # XBT/USD
    base: str
    quote: str
    pair_decimals: int
    lot_decimals: int
    cost_decimals: int
    ordermin: Decimal
    costmin: Decimal
    tick_size: Decimal
    status: str

    @classmethod
    def from_api(cls, key: str, v: dict) -> "PairInfo":
        return cls(key, v["altname"], v.get("wsname", v["altname"]), v["base"], v["quote"], int(v["pair_decimals"]),
                   int(v["lot_decimals"]), int(v.get("cost_decimals", 8)), D(v.get("ordermin", "0")),
                   D(v.get("costmin", "0")), D(v.get("tick_size") or Decimal(1).scaleb(-int(v["pair_decimals"]))),
                   v.get("status", "online"))

    def normalize(self, side: Side, qty: Decimal, price: Decimal) -> tuple[Decimal, Decimal]:
        """Round price to tick (buy: down, sell: up – never worse than intended) and quantity
        down to lot precision; then enforce exchange minimums."""
        if self.status != "online":
            raise OrderValidationError(f"{self.altname} status is {self.status}")
        if price <= 0 or qty <= 0:
            raise OrderValidationError("price and quantity must be positive")
        rnd = ROUND_FLOOR if side == Side.BUY else ROUND_CEILING
        p = (price / self.tick_size).to_integral_value(rounding=rnd) * self.tick_size
        p = p.quantize(Decimal(1).scaleb(-self.pair_decimals))
        q = qty.quantize(Decimal(1).scaleb(-self.lot_decimals), rounding=ROUND_DOWN)
        if q < self.ordermin:
            raise OrderValidationError(f"volume {q} below ordermin {self.ordermin} for {self.altname}")
        if q * p < self.costmin:
            raise OrderValidationError(f"cost {q * p} below costmin {self.costmin} for {self.altname}")
        return q, p


# --------------------------------------------------------------------------- REST client
class KrakenREST:
    def __init__(self, api_key: str | None = None, api_secret: str | None = None, private_enabled: bool | None = None,
                 tier: str = "starter", timeout: float = 10.0, base_url: str = API_URL, transport=None, sleep=time.sleep):
        self.key = api_key if api_key is not None else os.environ.get("KRAKEN_API_KEY")
        self.secret = api_secret if api_secret is not None else os.environ.get("KRAKEN_API_SECRET")
        flag = private_enabled if private_enabled is not None else os.environ.get("KRAKEN_PRIVATE_ENABLED", "false").lower() == "true"
        self.private_enabled = bool(flag and self.key and self.secret)
        self.timeout, self.base_url = timeout, base_url
        self.counter = CallCounter(tier, sleep=sleep)
        self.nonce = NonceSource()
        self.transport = transport or self._urllib_transport
        self.sleep = sleep

    def __repr__(self):  # never leak secrets in logs / tracebacks
        return f"KrakenREST(private_enabled={self.private_enabled}, key={'set' if self.key else 'unset'})"

    # transport(method, url, headers, body) -> (status, text); raises TimeoutError / OSError
    def _urllib_transport(self, method: str, url: str, headers: dict, body: bytes | None):
        req = urllib.request.Request(url, data=body, headers={"User-Agent": USER_AGENT, **headers}, method=method)
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as r:
                return r.status, r.read().decode()
        except urllib.error.HTTPError as e:
            return e.code, e.read().decode(errors="ignore")

    @staticmethod
    def _check(status: int, text: str):
        if status >= 500:
            raise KrakenUnavailable([f"HTTP {status}"])
        try:
            data = json.loads(text)
        except json.JSONDecodeError:
            raise KrakenUnavailable([f"invalid JSON (HTTP {status})"])
        errs = data.get("error") or []
        if errs:
            if any("Rate limit" in e or "Throttled" in e for e in errs):
                raise KrakenRateLimited(errs)
            if any(e.startswith("EService") for e in errs):
                raise KrakenUnavailable(errs)
            raise KrakenError(errs)
        return data.get("result")

    def public(self, method: str, params: dict | None = None, retries: int = 3):
        url = f"{self.base_url}/0/public/{method}"
        if params:
            url += "?" + urllib.parse.urlencode(params)
        for attempt in range(retries + 1):       # public GETs are idempotent -> safe to retry
            self.counter.acquire(1)
            try:
                return self._check(*self.transport("GET", url, {}, None))
            except (KrakenRateLimited, KrakenUnavailable, TimeoutError, OSError) as e:
                if attempt == retries:
                    if isinstance(e, KrakenError):
                        raise
                    raise KrakenUnavailable([f"network: {type(e).__name__}"])
                self.sleep(min(30.0, 1.5 * 2 ** attempt))

    def private(self, method: str, params: dict | None = None):
        if not self.private_enabled:
            raise PrivateApiDisabled(f"private API disabled – {method} not sent (set credentials + KRAKEN_PRIVATE_ENABLED=true)")
        path = f"/0/private/{method}"
        if method not in TRADING_METHODS:          # trading calls use the engine limiter instead
            self.counter.acquire(2 if method in COST_2_METHODS else 1)
        nonce = self.nonce.next()
        body = urllib.parse.urlencode({"nonce": nonce, **(params or {})})
        headers = {"API-Key": self.key, "API-Sign": kraken_signature(path, body, nonce, self.secret),
                   "Content-Type": "application/x-www-form-urlencoded; charset=utf-8"}
        try:
            status, text = self.transport("POST", self.base_url + path, headers, body.encode())
        except (TimeoutError, OSError) as e:
            # for AddOrder this means: order MAY exist -> caller must reconcile, never resend blindly
            raise BrokerTimeout(f"{method}: {type(e).__name__}") from None
        return self._check(status, text)


# --------------------------------------------------------------------------- market data
class KrakenMarketData:
    origin = DataOrigin.LIVE
    name = "kraken-rest"

    def __init__(self, rest: KrakenREST | None = None):
        self.rest = rest or KrakenREST(private_enabled=False)
        self._pairs: dict[str, PairInfo] = {}
        self._pairs_ts = 0.0

    def server_time(self) -> datetime:
        return datetime.fromtimestamp(self.rest.public("Time")["unixtime"], timezone.utc)

    def system_status(self) -> str:
        return self.rest.public("SystemStatus")["status"]

    def pairs(self, refresh_seconds: int = 3600) -> dict[str, PairInfo]:
        if not self._pairs or time.time() - self._pairs_ts > refresh_seconds:
            res = self.rest.public("AssetPairs")
            self._pairs = {}
            for k, v in res.items():
                info = PairInfo.from_api(k, v)
                self._pairs[info.altname] = info
            self._pairs_ts = time.time()
        return self._pairs

    def pair(self, altname: str) -> PairInfo:
        p = self.pairs().get(altname)
        if p is None:
            raise OrderValidationError(f"unknown Kraken pair {altname}")
        return p

    def ticker(self, altnames: list[str]) -> dict[str, dict]:
        res = self.rest.public("Ticker", {"pair": ",".join(altnames)})
        by_alt = {}
        pairs = self.pairs()
        key_to_alt = {p.key: a for a, p in pairs.items()}
        for k, v in res.items():
            by_alt[key_to_alt.get(k, k)] = v
        return by_alt

    def quote(self, altname: str, at=None) -> Quote:
        t = self.ticker([altname])[altname]
        return Quote(altname, D(t["b"][0]), D(t["a"][0]), datetime.now(timezone.utc), DataOrigin.LIVE, "kraken:Ticker")

    def ohlc(self, altname: str, interval: int = 1440, since: int | None = None) -> list[list]:
        """Up to 720 most recent candles; the LAST row is the current, uncommitted candle."""
        params = {"pair": altname, "interval": interval}
        if since:
            params["since"] = since
        res = self.rest.public("OHLC", params)
        rows = next(v for k, v in res.items() if k != "last")
        return rows

    def depth(self, altname: str, count: int = 25) -> dict:
        res = self.rest.public("Depth", {"pair": altname, "count": count})
        return next(iter(res.values()))


# --------------------------------------------------------------------------- broker
_STATUS = {"pending": OrderStatus.ACCEPTED, "open": OrderStatus.ACCEPTED, "closed": OrderStatus.FILLED,
           "canceled": OrderStatus.CANCELED, "expired": OrderStatus.EXPIRED}


def kraken_cl_ord_id(client_order_id: str) -> str:
    """Our deterministic id -> Kraken 'short UUID' format (32 hex chars), stable across restarts."""
    return hashlib.sha256(client_order_id.encode()).hexdigest()[:32]


class KrakenBroker(BrokerClient):
    """Real-money Kraken spot broker. Instantiable only with private API enabled.

    Ambiguity rules (review 30.11.2026, findings 1-3):
      * Once AddOrder MAY have reached Kraken (timeout, HTTP 5xx, invalid JSON, EService, or any
        error AFTER a successful AddOrder) the result is BrokerTimeout -> engine state UNKNOWN.
        Only explicit validation errors (EOrder/EGeneral/EAPI before acceptance) are rejections.
      * The engine never resends before `resend_grace_seconds` (order deadline + margin): the
        AddOrder `deadline` guarantees Kraken rejects a queued order after that time, and
        cl_ord_id uniqueness only covers OPEN orders, so an earlier resend could double-execute.
      * Lookups use the txid returned by AddOrder (QueryOrders, 1 call, no open/closed race);
        without txid both lists are searched twice to close the open->closed race.
    Cash model: get_cash() returns the CHF value of all cash assets (CHF + USD at fx_fn);
    buying a USD pair additionally requires a sufficient USD balance (no automatic conversion).
    """
    origin = DataOrigin.LIVE

    def __init__(self, md: KrakenMarketData, rest: KrakenREST, universe: list[str], fx_fn=None,
                 cash_assets: tuple[str, ...] = ("CHF", "ZUSD"), order_deadline_s: int = 30, deadline_margin_s: int = 30):
        if not rest.private_enabled:
            raise PrivateApiDisabled("KrakenBroker requires enabled private API")
        self.md, self.rest = md, rest
        bases = [md.pair(a).base for a in universe]
        if len(set(bases)) != len(bases):
            raise ValueError("each base asset may appear only once in the universe (unambiguous positions)")
        self.universe = list(universe)
        self.cash_assets = cash_assets
        self.fx_fn = fx_fn or (lambda ccy: Decimal(1) if ccy in ("CHF", "ZCHF") else None)
        self.deadline_s = order_deadline_s
        self.resend_grace_seconds = order_deadline_s + deadline_margin_s
        self._txids: dict[str, str] = {}

    # ---- helpers
    def _alt(self, pair_key_or_alt: str) -> str:
        pairs = self.md.pairs()
        if pair_key_or_alt in pairs:
            return pair_key_or_alt
        for alt, p in pairs.items():
            if p.key == pair_key_or_alt or p.wsname == pair_key_or_alt:
                return alt
        return pair_key_or_alt

    def _ccy(self, alt: str) -> str:
        q = self.md.pair(alt).quote
        return {"ZUSD": "USD", "USD": "USD", "CHF": "CHF", "ZCHF": "CHF", "ZEUR": "EUR"}.get(q, q)

    def _fx(self, ccy: str) -> Decimal:
        rate = self.fx_fn(ccy)
        if rate is None:
            raise BrokerError(f"no FX rate for {ccy} – cannot book in CHF")
        return D(rate)

    def _order_from_kraken(self, cid: str, txid: str, o: dict) -> BrokerOrder:
        vol, ex = D(o["vol"]), D(o.get("vol_exec", "0"))
        st = _STATUS.get(o.get("status"), OrderStatus.UNKNOWN)
        if st == OrderStatus.ACCEPTED and ex > 0:
            st = OrderStatus.PARTIALLY_FILLED
        if st == OrderStatus.FILLED and ex < vol:
            st = OrderStatus.CANCELED  # closed with remainder -> treat remainder as cancelled
        avg = D(o["price"]) if ex > 0 and D(o.get("price", "0")) > 0 else None
        side = Side.BUY if o["descr"]["type"] == "buy" else Side.SELL
        return BrokerOrder(cid, txid, self._alt(o["descr"]["pair"]), side, vol, ex, avg, st, D(o.get("fee", "0")),
                           datetime.fromtimestamp(float(o.get("opentm", 0)), timezone.utc))

    def _find(self, cid: str) -> tuple[str, dict] | None:
        txid = self._txids.get(cid)
        if txid:
            res = self.rest.private("QueryOrders", {"txid": txid, "trades": "true"})
            if txid in (res or {}):
                return txid, res[txid]
        clid = kraken_cl_ord_id(cid)
        # Open -> Closed -> Open: an order moving from open to closed between calls is still found
        for method in ("OpenOrders", "ClosedOrders", "OpenOrders"):
            res = self.rest.private(method, {"cl_ord_id": clid, "trades": "true"}) or {}
            orders = res.get("open") if method == "OpenOrders" else res.get("closed")
            for tx, o in (orders or {}).items():
                if o.get("cl_ord_id") == clid:
                    self._txids[cid] = tx
                    return tx, o
        return None

    # ---- BrokerClient
    def is_healthy(self) -> bool:
        try:
            return self.md.system_status() == "online"
        except BrokerError:
            return False

    def submit_order(self, req: OrderRequest) -> BrokerOrder:
        if req.order_type != "limit" or req.limit_price is None:
            raise OrderValidationError("only limit orders are allowed")
        info = self.md.pair(req.symbol)
        qty, price = info.normalize(req.side, D(req.qty), D(req.limit_price))
        bal = self.balances()
        if req.side == Side.BUY:
            need = qty * price * (1 + DEFAULT_TAKER_FEE)
            have = bal.get(info.quote, Decimal(0)) - self._held(info.quote)
            if have < need:   # definite local rejection, nothing sent
                raise BrokerError(f"insufficient {info.quote} balance ({have} < {need}); convert manually – the system never converts or transfers funds")
        elif qty > bal.get(info.base, Decimal(0)):
            raise BrokerError("insufficient position – short selling not permitted")
        params = {"pair": info.altname, "type": req.side.value.lower(), "ordertype": "limit",
                  "volume": str(qty), "price": str(price), "cl_ord_id": kraken_cl_ord_id(req.client_order_id),
                  "deadline": (datetime.now(timezone.utc) + timedelta(seconds=self.deadline_s)).strftime("%Y-%m-%dT%H:%M:%SZ")}
        if req.post_only:
            params["oflags"] = "post"
        try:
            res = self.rest.private("AddOrder", params)
        except (KrakenUnavailable, KrakenRateLimited) as e:
            if isinstance(e, KrakenRateLimited) and any(x.startswith(("EAPI:Rate", "EOrder:Rate")) for x in e.errors):
                raise   # explicit rejection before processing
            raise BrokerTimeout(f"AddOrder ambiguous: {e}") from None     # HTTP 5xx / EService / bad JSON
        txids = (res or {}).get("txid") or []
        if txids:
            self._txids[req.client_order_id] = txids[0]
        try:
            found = self._find(req.client_order_id)
        except BrokerError as e:   # order exists at Kraken -> never REJECTED, reconcile later
            raise BrokerTimeout(f"order accepted, lookup failed: {e}") from None
        if found is None:
            raise BrokerTimeout("order accepted but not yet visible – reconcile")
        return self._order_from_kraken(req.client_order_id, *found)

    def validate_order(self, req: OrderRequest) -> dict:
        """Kraken-side validation without trading (validate=true)."""
        info = self.md.pair(req.symbol)
        qty, price = info.normalize(req.side, D(req.qty), D(req.limit_price))
        return self.rest.private("AddOrder", {"pair": info.altname, "type": req.side.value.lower(), "ordertype": "limit",
                                              "volume": str(qty), "price": str(price), "validate": "true"})

    def get_order(self, client_order_id: str) -> BrokerOrder | None:
        found = self._find(client_order_id)
        return self._order_from_kraken(client_order_id, *found) if found else None

    def cancel_order(self, client_order_id: str) -> BrokerOrder:
        try:
            self.rest.private("CancelOrder", {"cl_ord_id": kraken_cl_ord_id(client_order_id)})
        except KrakenError as e:
            if not any("Unknown order" in x for x in e.errors):
                raise
        bo = self.get_order(client_order_id)
        if bo is None:
            raise BrokerError(f"order {client_order_id} unknown at Kraken")
        return bo

    def cancel_all(self) -> int:
        return int(self.rest.private("CancelAll").get("count", 0))

    def arm_dead_mans_switch(self, timeout_s: int = 120) -> dict:
        """Kraken cancels all open orders if this is not refreshed within timeout_s."""
        return self.rest.private("CancelAllOrdersAfter", {"timeout": int(timeout_s)})

    def balances(self) -> dict[str, Decimal]:
        """TOTAL balances (funds reserved by own resting orders are still owned). The engine tracks
        its own reservations; subtracting hold_trade here would double count (review finding 5)."""
        res = self.rest.private("BalanceEx")
        self._holds = {a: D(v.get("hold_trade", "0")) for a, v in res.items()}
        return {a: D(v["balance"]) for a, v in res.items()}

    def _held(self, asset: str) -> Decimal:
        return getattr(self, "_holds", {}).get(asset, Decimal(0))

    def get_positions(self) -> dict[str, Decimal]:
        bal = self.balances()
        out = {}
        for alt in self.universe:
            q = bal.get(self.md.pair(alt).base, Decimal(0))
            if q > 0:
                out[alt] = q
        return out

    def get_cash(self) -> Decimal:
        """CHF value of all cash assets (CHF + USD converted with fx_fn)."""
        bal = self.balances()
        total = Decimal(0)
        for a in self.cash_assets:
            amt = bal.get(a, Decimal(0))
            if amt:
                ccy = {"ZUSD": "USD", "ZCHF": "CHF"}.get(a, a)
                total += amt * self._fx(ccy)
        return total

    def fills_since(self, client_order_id: str) -> list[Fill]:
        found = self._find(client_order_id)
        if not found or not found[1].get("trades"):
            return []
        ids = list(found[1]["trades"])
        out = []
        for i in range(0, len(ids), 20):            # QueryTrades accepts at most 20 txids
            res = self.rest.private("QueryTrades", {"txid": ",".join(ids[i:i + 20])})
            for tid, t in res.items():
                alt = self._alt(t["pair"])
                ccy = self._ccy(alt)
                out.append(Fill(client_order_id, alt, Side.BUY if t["type"] == "buy" else Side.SELL, D(t["vol"]),
                                D(t["price"]), D(t["fee"]), datetime.fromtimestamp(float(t["time"]), timezone.utc), tid,
                                ccy, self._fx(ccy)))
        return out

    def fee_rates(self, altname: str) -> tuple[Decimal, Decimal]:
        """(maker, taker) as fractions from TradeVolume; falls back to Tier-1 defaults."""
        try:
            res = self.rest.private("TradeVolume", {"pair": altname})
            t = next(iter(res.get("fees", {}).values()))
            m = next(iter(res.get("fees_maker", {}).values()), t)
            return D(m["fee"]) / 100, D(t["fee"]) / 100
        except (BrokerError, StopIteration, KeyError):
            return DEFAULT_MAKER_FEE, DEFAULT_TAKER_FEE
