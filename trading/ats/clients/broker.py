"""Broker client interface + deterministic paper broker.

Real broker adapters must implement `BrokerClient` using the broker's officially documented
API, with trading-only keys (no withdrawal permission). No adapter for real money is
enabled in this build; see docs/BROKER_INTEGRATION.md.
"""
from __future__ import annotations

import random
import uuid
from abc import ABC, abstractmethod
from dataclasses import replace
from decimal import Decimal

from ats.core.clock import Clock
from ats.core.money import D, money
from ats.core.types import BrokerOrder, DataOrigin, Fill, OrderRequest, OrderStatus, Side


class BrokerError(Exception):
    pass


class BrokerTimeout(BrokerError):
    """The request may or may not have reached the broker – state is UNKNOWN."""


class BrokerClient(ABC):
    origin: DataOrigin

    @abstractmethod
    def submit_order(self, req: OrderRequest) -> BrokerOrder: ...

    @abstractmethod
    def get_order(self, client_order_id: str) -> BrokerOrder | None:
        """Lookup by OUR client_order_id. None = broker has never seen it."""

    @abstractmethod
    def cancel_order(self, client_order_id: str) -> BrokerOrder: ...

    @abstractmethod
    def get_positions(self) -> dict[str, Decimal]: ...

    @abstractmethod
    def get_cash(self) -> Decimal: ...

    @abstractmethod
    def fills_since(self, client_order_id: str) -> list[Fill]: ...

    def is_healthy(self) -> bool:
        return True


class PaperBroker(BrokerClient):
    """Simulated broker. Limit orders fill against the provided quote with slippage, fees,
    optional partial fills and optional injected failures (for resilience tests).
    Duplicate client_order_ids are rejected (idempotency like real brokers)."""

    origin = DataOrigin.PAPER

    def __init__(self, cash: Decimal, quote_fn, clock: Clock, fee_bps: Decimal = Decimal("5"),
                 min_fee: Decimal = Decimal("1.00"), slippage_bps: Decimal = Decimal("2"),
                 partial_fill_prob: float = 0.0, timeout_prob: float = 0.0,
                 lost_request_prob: float = 0.0, seed: int = 7):
        self.cash = money(cash)
        self.quote_fn = quote_fn
        self.clock = clock
        self.fee_bps, self.min_fee, self.slippage_bps = fee_bps, min_fee, slippage_bps
        self.partial_fill_prob, self.timeout_prob, self.lost_request_prob = partial_fill_prob, timeout_prob, lost_request_prob
        self.rng = random.Random(seed)
        self.orders: dict[str, BrokerOrder] = {}
        self.positions: dict[str, Decimal] = {}
        self.fills: dict[str, list[Fill]] = {}
        self.healthy = True

    def is_healthy(self) -> bool:
        return self.healthy

    def _fill(self, o: BrokerOrder, limit: Decimal | None) -> BrokerOrder:
        q = self.quote_fn(o.symbol)
        slip = Decimal(1) + (self.slippage_bps / 10000) * (1 if o.side == Side.BUY else -1)
        px = (q.ask if o.side == Side.BUY else q.bid) * slip
        if limit is not None and ((o.side == Side.BUY and px > limit) or (o.side == Side.SELL and px < limit)):
            return o  # resting, not marketable
        remaining = o.qty - o.filled_qty
        fill_qty = remaining
        if self.partial_fill_prob and self.rng.random() < self.partial_fill_prob and remaining > 1:
            fill_qty = (remaining / 2).to_integral_value()
        notional = fill_qty * px
        fee = max(self.min_fee, money(notional * self.fee_bps / 10000))
        if o.side == Side.BUY:
            if notional + fee > self.cash:
                return replace(o, status=OrderStatus.REJECTED)
            self.cash -= money(notional + fee)
            self.positions[o.symbol] = self.positions.get(o.symbol, Decimal(0)) + fill_qty
        else:
            held = self.positions.get(o.symbol, Decimal(0))
            if fill_qty > held:
                return replace(o, status=OrderStatus.REJECTED)  # no naked shorts
            self.cash += money(notional - fee)
            self.positions[o.symbol] = held - fill_qty
            if self.positions[o.symbol] == 0:
                del self.positions[o.symbol]
        new_filled = o.filled_qty + fill_qty
        avg = px if o.avg_fill_price is None else (o.avg_fill_price * o.filled_qty + px * fill_qty) / new_filled
        self.fills.setdefault(o.client_order_id, []).append(
            Fill(o.client_order_id, o.symbol, o.side, fill_qty, px, fee, self.clock.now(),
                 f"X-{uuid.uuid4().hex[:12]}"))
        status = OrderStatus.FILLED if new_filled == o.qty else OrderStatus.PARTIALLY_FILLED
        return replace(o, filled_qty=new_filled, avg_fill_price=avg, status=status, fees=o.fees + fee,
                       updated_at=self.clock.now())

    def submit_order(self, req: OrderRequest) -> BrokerOrder:
        if not self.healthy:
            raise BrokerError("broker unavailable")
        if req.client_order_id in self.orders:
            raise BrokerError(f"duplicate client_order_id {req.client_order_id}")
        if req.order_type != "limit" or req.limit_price is None:
            raise BrokerError("paper broker accepts limit orders only")
        if req.side == Side.SELL and D(req.qty) > self.positions.get(req.symbol, Decimal(0)):
            raise BrokerError("insufficient position – short selling not permitted")
        if self.lost_request_prob and self.rng.random() < self.lost_request_prob:
            raise BrokerTimeout("request lost before reaching broker")
        o = BrokerOrder(req.client_order_id, f"P-{uuid.uuid4().hex[:10]}", req.symbol, req.side, D(req.qty),
                        Decimal(0), None, OrderStatus.ACCEPTED, updated_at=self.clock.now())
        o = self._fill(o, req.limit_price)
        self.orders[req.client_order_id] = o
        self._limits = getattr(self, "_limits", {})
        self._limits[req.client_order_id] = req.limit_price
        if self.timeout_prob and self.rng.random() < self.timeout_prob:
            raise BrokerTimeout("response lost after broker accepted the order")
        return o

    def poll(self) -> None:
        """Advance resting/partial orders (called by the engine each cycle)."""
        for cid, o in list(self.orders.items()):
            if o.status in (OrderStatus.ACCEPTED, OrderStatus.PARTIALLY_FILLED):
                self.orders[cid] = self._fill(o, self._limits.get(cid))

    def get_order(self, client_order_id: str) -> BrokerOrder | None:
        if not self.healthy:
            raise BrokerError("broker unavailable")
        return self.orders.get(client_order_id)

    def cancel_order(self, client_order_id: str) -> BrokerOrder:
        o = self.orders[client_order_id]
        if o.status in (OrderStatus.ACCEPTED, OrderStatus.PARTIALLY_FILLED):
            o = replace(o, status=OrderStatus.CANCELED, updated_at=self.clock.now())
            self.orders[client_order_id] = o
        return o

    def get_positions(self) -> dict[str, Decimal]:
        return dict(self.positions)

    def get_cash(self) -> Decimal:
        return self.cash

    def fills_since(self, client_order_id: str) -> list[Fill]:
        return list(self.fills.get(client_order_id, []))
