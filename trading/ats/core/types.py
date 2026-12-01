"""Core domain types. All money/quantity values are Decimal (never float)."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from decimal import Decimal
from enum import Enum


class OperatingMode(str, Enum):
    RUNNING = "RUNNING"              # live trading – requires owner-approved risk policy
    PAPER_TRADING = "PAPER_TRADING"  # simulated broker, simulated money
    SHADOW_TRADING = "SHADOW_TRADING"  # decisions logged, no orders at all
    PAUSED = "PAUSED"                # no new positions, existing managed by protective rules
    SAFE_MODE = "SAFE_MODE"          # component failure: no new positions, reduce-only
    EMERGENCY_STOP = "EMERGENCY_STOP"  # kill switch: only owner can clear


class Decision(str, Enum):
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    WAIT = "WAIT"
    NO_TRADE = "NO_TRADE"


class Side(str, Enum):
    BUY = "BUY"
    SELL = "SELL"


class OrderStatus(str, Enum):
    NEW = "NEW"                    # created locally, capital reserved, not yet sent
    SUBMITTING = "SUBMITTING"      # request in flight
    ACCEPTED = "ACCEPTED"          # acknowledged by broker
    PARTIALLY_FILLED = "PARTIALLY_FILLED"
    FILLED = "FILLED"
    CANCEL_PENDING = "CANCEL_PENDING"
    CANCELED = "CANCELED"
    REJECTED = "REJECTED"
    EXPIRED = "EXPIRED"
    UNKNOWN = "UNKNOWN"            # timeout / ambiguous – MUST reconcile before any resend


TERMINAL_STATUSES = {OrderStatus.FILLED, OrderStatus.CANCELED, OrderStatus.REJECTED, OrderStatus.EXPIRED}


class DataOrigin(str, Enum):
    """Provenance label shown everywhere (dashboard, reports)."""
    LIVE = "LIVE"            # real broker / real market
    PAPER = "PAPER"          # paper broker with real or simulated prices
    SIMULATED = "SIMULATED"  # synthetic data – never to be mistaken for reality
    BACKTEST = "BACKTEST"
    ESTIMATE = "ESTIMATE"


@dataclass(frozen=True)
class Instrument:
    symbol: str
    asset_class: str = "equity_etf"
    currency: str = "CHF"
    lot_size: Decimal = Decimal("1")
    min_qty: Decimal = Decimal("1")


@dataclass(frozen=True)
class Quote:
    symbol: str
    bid: Decimal
    ask: Decimal
    ts: datetime
    origin: DataOrigin
    source: str

    @property
    def mid(self) -> Decimal:
        return (self.bid + self.ask) / 2

    @property
    def spread_bps(self) -> Decimal:
        if self.mid <= 0:
            return Decimal("Infinity")
        return (self.ask - self.bid) / self.mid * Decimal(10000)


@dataclass
class Signal:
    symbol: str
    strategy: str
    side: Side
    strength: float          # 0..1 deterministic score from the strategy
    entry_ref: Decimal       # reference price (last close)
    stop_loss: Decimal
    take_profit: Decimal | None
    expected_return: float   # historical expectancy per trade (fraction), from validated backtest
    win_rate: float
    regime: str
    rationale: str
    ts: datetime
    data_origin: DataOrigin = DataOrigin.SIMULATED
    features: dict = field(default_factory=dict)


@dataclass
class OrderRequest:
    client_order_id: str
    symbol: str
    side: Side
    qty: Decimal
    order_type: str              # "limit" only by default (no unbounded market orders)
    limit_price: Decimal | None
    stop_loss: Decimal | None = None
    decision_id: str | None = None
    reduce_only: bool = False
    post_only: bool = False       # maker-only entry (rejected instead of crossing the spread)
    fx_to_chf: Decimal = Decimal(1)  # quote currency -> CHF (for cash reservation in CHF)


@dataclass
class BrokerOrder:
    client_order_id: str
    broker_order_id: str | None
    symbol: str
    side: Side
    qty: Decimal
    filled_qty: Decimal
    avg_fill_price: Decimal | None
    status: OrderStatus
    fees: Decimal = Decimal("0")
    updated_at: datetime | None = None


@dataclass
class Fill:
    client_order_id: str
    symbol: str
    side: Side
    qty: Decimal
    price: Decimal
    fee: Decimal
    ts: datetime
    exec_id: str = ""      # broker execution id – unique per fill (dedupe key)
    currency: str = "CHF"  # quote currency of price and fee
    fx_to_chf: Decimal = Decimal(1)   # rate used to book this fill in CHF (tax/accounting)
