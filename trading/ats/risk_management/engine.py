"""Deterministic risk engine with non-overridable veto.

No language model is consulted here. Every check returns a named result so that each
decision is fully explainable in the decision log.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from decimal import Decimal

from ats.core.money import D, floor_to_lot, money
from ats.core.types import Instrument, Quote, Side, Signal
from ats.risk_management.policy import RiskPolicy


@dataclass
class AccountState:
    equity: Decimal
    cash: Decimal
    reserved_cash: Decimal
    peak_equity: Decimal
    pnl_day: Decimal
    pnl_week: Decimal
    pnl_month: Decimal
    consecutive_losses: int
    positions: dict[str, dict] = field(default_factory=dict)   # symbol -> {value, asset_class}
    open_order_symbols: set[str] = field(default_factory=set)
    orders_today: int = 0
    risk_capital: Decimal | None = None  # capital base for sizing (see capital.py); None -> equity

    @property
    def sizing_base(self) -> Decimal:
        return min(self.equity, self.risk_capital) if self.risk_capital is not None else self.equity

    @property
    def drawdown(self) -> Decimal:
        if self.peak_equity <= 0:
            return Decimal(0)
        return max(Decimal(0), (self.peak_equity - self.equity) / self.peak_equity)

    @property
    def available_cash(self) -> Decimal:
        return self.cash - self.reserved_cash


@dataclass
class CheckResult:
    name: str
    passed: bool
    detail: str


@dataclass
class RiskVerdict:
    approved: bool
    qty: Decimal
    order_value: Decimal
    risk_amount: Decimal
    checks: list[CheckResult]
    halt_reason: str | None = None   # set when a portfolio-level limit requires PAUSE/STOP

    @property
    def failed(self) -> list[CheckResult]:
        return [c for c in self.checks if not c.passed]


class RiskEngine:
    def __init__(self, policy: RiskPolicy):
        self.p = policy

    # -- portfolio-level circuit breakers --------------------------------
    def circuit_breakers(self, acct: AccountState) -> tuple[str | None, str]:
        """Returns (target_mode or None, reason). Evaluated before every cycle."""
        e = acct.equity if acct.equity > 0 else Decimal(1)
        if acct.drawdown >= self.p.dec("loss_limits.max_drawdown_pct"):
            return "EMERGENCY_STOP", f"drawdown {acct.drawdown:.4f} >= limit"
        for key, pnl in (("max_daily_loss_pct", acct.pnl_day), ("max_weekly_loss_pct", acct.pnl_week),
                         ("max_monthly_loss_pct", acct.pnl_month)):
            if pnl < 0 and (-pnl / e) >= self.p.dec(f"loss_limits.{key}"):
                return "PAUSED", f"{key} breached ({pnl} CHF)"
        if acct.consecutive_losses >= int(self.p.get("loss_limits.max_consecutive_losses")):
            return "PAUSED", f"{acct.consecutive_losses} consecutive losses – analysis required"
        return None, "ok"

    # -- position sizing ------------------------------------------------
    def size_position(self, acct: AccountState, entry: Decimal, stop: Decimal,
                      inst: Instrument, fx_to_chf: Decimal = Decimal(1)) -> tuple[Decimal, Decimal]:
        """Fixed-fractional sizing: qty = (equity * risk%) / (entry - stop), capped by
        position-%, available cash (minus reserve) and fat-finger cap. Returns (qty, risk_chf)."""
        per_unit_risk = (entry - stop) * fx_to_chf
        if per_unit_risk <= 0:
            return Decimal(0), Decimal(0)
        equity = acct.sizing_base
        risk_budget = equity * self.p.dec("per_trade.max_risk_pct")
        qty_risk = risk_budget / per_unit_risk
        unit_cost = entry * fx_to_chf
        reserve = equity * self.p.dec("capital.cash_reserve_pct")
        caps = [
            qty_risk,
            equity * self.p.dec("per_trade.max_position_pct") / unit_cost,
            max(Decimal(0), acct.available_cash - reserve) / unit_cost,
            self.p.dec("instruments.fat_finger_max_order_value") / unit_cost,
        ]
        qty = floor_to_lot(max(Decimal(0), min(caps)), inst.lot_size)
        if qty < inst.min_qty:
            return Decimal(0), Decimal(0)
        return qty, money(qty * per_unit_risk)

    # -- pre-trade validation --------------------------------------------
    def evaluate(self, sig: Signal, inst: Instrument, quote: Quote, acct: AccountState,
                 avg_daily_value: Decimal, avg_daily_volume: Decimal, cost_bps: Decimal,
                 correlated_exposure: Decimal, fx_to_chf: Decimal = Decimal(1)) -> RiskVerdict:
        p = self.p
        checks: list[CheckResult] = []

        def chk(name, ok, detail):
            checks.append(CheckResult(name, bool(ok), detail))

        halt, why = self.circuit_breakers(acct)
        chk("circuit_breakers", halt is None, why)
        chk("symbol_approved", sig.symbol in p.approved_symbols, sig.symbol)
        chk("long_only", sig.side == Side.BUY or sig.symbol in acct.positions,
            "short selling disabled" if sig.side == Side.SELL else "buy")
        chk("no_duplicate_order", sig.symbol not in acct.open_order_symbols, "open order exists" if sig.symbol in acct.open_order_symbols else "none")
        chk("not_already_held", sig.symbol not in acct.positions, "position already open (no pyramiding/averaging down)")
        chk("max_open_positions", len(acct.positions) < int(p.get("portfolio.max_open_positions")),
            f"{len(acct.positions)} open")
        chk("orders_per_day", acct.orders_today < int(p.get("orders.max_orders_per_day")), str(acct.orders_today))
        chk("spread", quote.spread_bps <= p.dec("per_trade.max_spread_bps"), f"{quote.spread_bps:.1f} bp")
        chk("liquidity_adv", avg_daily_value >= p.dec("per_trade.min_avg_daily_value"), f"ADV {avg_daily_value:.0f}")
        chk("stop_defined", sig.stop_loss is not None and sig.stop_loss < quote.ask, f"stop {sig.stop_loss}")

        entry = quote.ask
        qty, risk_chf = self.size_position(acct, entry, sig.stop_loss, inst, fx_to_chf)
        order_value = money(qty * entry * fx_to_chf)
        chk("size_positive", qty > 0, f"qty {qty}")
        if avg_daily_volume > 0:
            chk("participation", qty <= avg_daily_volume * p.dec("per_trade.max_participation_pct"),
                f"{qty} vs ADV {avg_daily_volume}")
        chk("fat_finger", order_value <= p.dec("instruments.fat_finger_max_order_value"), f"{order_value} CHF")

        # reward/risk: with a take-profit -> classic R:R; without (trailing exits) -> the
        # validated expectancy expressed in R multiples must reach min_expectancy_r
        risk_per_unit = entry - sig.stop_loss
        if sig.take_profit is not None and risk_per_unit > 0:
            rr = (sig.take_profit - entry) / risk_per_unit
            chk("reward_risk", rr >= p.dec("per_trade.min_reward_risk"), f"R:R {rr:.2f}")
        else:
            exp_r = D(sig.expected_return) * entry / risk_per_unit if risk_per_unit > 0 else Decimal(0)
            chk("expectancy_r", exp_r >= p.dec("per_trade.min_expectancy_r"), f"expectancy {exp_r:.2f} R")
        edge_bps = D(sig.expected_return) * 10000 - cost_bps
        chk("net_edge_after_costs", edge_bps >= p.dec("per_trade.min_expected_net_edge_bps"),
            f"expected {D(sig.expected_return)*10000:.1f} bp - costs {cost_bps:.1f} bp = {edge_bps:.1f} bp")

        # exposure limits (after this trade)
        e = acct.equity
        gross_after = sum((D(v["value"]) for v in acct.positions.values()), Decimal(0)) + order_value
        chk("gross_exposure", gross_after <= e * p.dec("portfolio.max_gross_exposure_pct"), f"{gross_after:.2f}")
        ac_limits = p.get("portfolio.max_asset_class_pct")
        ac_after = sum((D(v["value"]) for v in acct.positions.values() if v["asset_class"] == inst.asset_class),
                       Decimal(0)) + order_value
        ac_limit = D(str(ac_limits.get(inst.asset_class, "0")))
        chk("asset_class_exposure", ac_after <= e * ac_limit, f"{inst.asset_class} {ac_after:.2f} / limit {ac_limit}")
        chk("correlated_exposure", correlated_exposure + order_value <= e * p.dec("portfolio.max_correlated_exposure_pct"),
            f"{correlated_exposure + order_value:.2f}")
        chk("cash_available", order_value <= acct.available_cash - e * p.dec("capital.cash_reserve_pct"),
            f"available {acct.available_cash:.2f}")

        approved = all(c.passed for c in checks)
        return RiskVerdict(approved, qty if approved else Decimal(0), order_value, risk_chf, checks,
                           halt_reason=why if halt else None)
