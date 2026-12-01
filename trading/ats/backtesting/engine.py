"""Bar-based backtester with realistic frictions.

Research-grade (float arithmetic); live accounting uses Decimal. Execution model:
  * signals computed on bar t close, orders execute at bar t+1 OPEN (no look-ahead)
  * cost = half spread + slippage + broker fee (bps, with minimum fee) + FX conversion fee
  * stops are checked against bar low; gaps through the stop fill at the open (worse)
  * fill quantity capped at `participation` x bar volume (partial fills)
  * random order failures (`fail_prob`) skip the entry
  * position size = fixed-fractional risk on current equity, capped by max_position_pct
"""
from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
import pandas as pd

from ats.strategies.library import Strategy


@dataclass
class Costs:
    spread_bps: float = 5.0
    slippage_bps: float = 3.0
    fee_bps: float = 5.0
    min_fee: float = 1.0
    fx_bps: float = 0.0          # e.g. 25-150 bp for CHF->USD at retail brokers
    participation: float = 0.01
    fail_prob: float = 0.0
    latency_bars: int = 1        # execution delay in bars (>=1)
    entry_fee_bps: float | None = None   # e.g. Kraken maker 40 bp (post-only entry); None -> fee_bps
    exit_fee_bps: float | None = None    # e.g. Kraken taker 80 bp (stop / signal exit); None -> fee_bps


@dataclass
class BTConfig:
    initial_capital: float = 10_000.0
    risk_pct: float = 0.005
    max_position_pct: float = 0.10
    costs: Costs = field(default_factory=Costs)
    seed: int = 1
    periods_per_year: int = 252   # 365 for crypto daily bars (24/7 market)
    lot_size: float = 1.0         # 1 share for equities; 1e-8 for crypto (fractional units)


@dataclass
class BTResult:
    equity: pd.Series
    trades: pd.DataFrame
    metrics: dict


def _metrics(equity: pd.Series, trades: pd.DataFrame, initial: float, ppy: int = 252) -> dict:
    rets = equity.pct_change().dropna()
    years = max(len(equity) / ppy, 1e-9)
    total = equity.iloc[-1] / initial - 1
    cagr = (equity.iloc[-1] / initial) ** (1 / years) - 1 if equity.iloc[-1] > 0 else -1.0
    sd = rets.std()
    down = rets[rets < 0].std()
    peak = equity.cummax()
    dd = (equity / peak - 1).min()
    wins = trades[trades["pnl"] > 0] if len(trades) else trades
    losses = trades[trades["pnl"] <= 0] if len(trades) else trades
    gp, gl = (wins["pnl"].sum() if len(trades) else 0.0), (-losses["pnl"].sum() if len(trades) else 0.0)
    return {
        "total_return": float(total), "cagr": float(cagr),
        "sharpe": float(rets.mean() / sd * np.sqrt(ppy)) if sd and sd > 0 else 0.0,
        "sortino": float(rets.mean() / down * np.sqrt(ppy)) if down and down > 0 else 0.0,
        "max_drawdown": float(dd), "trades": int(len(trades)),
        "win_rate": float(len(wins) / len(trades)) if len(trades) else 0.0,
        "profit_factor": float(gp / gl) if gl > 0 else (float("inf") if gp > 0 else 0.0),
        "avg_win": float(wins["pnl"].mean()) if len(wins) else 0.0,
        "avg_loss": float(losses["pnl"].mean()) if len(losses) else 0.0,
        "expectancy_ret": float(trades["ret"].mean()) if len(trades) else 0.0,
        "total_costs": float(trades["costs"].sum()) if len(trades) else 0.0,
    }


def run_backtest(df: pd.DataFrame, strat: Strategy, cfg: BTConfig | None = None, trade_from: int = 0,
                 liquidate_at_end: bool = False) -> BTResult:
    """trade_from: no entries before this bar index (warm-up bars only feed indicators).
    liquidate_at_end: close an open position at the last close INCLUDING exit costs, so a scored
    segment never ends with unrealised, fee-free gains (walk-forward realism)."""
    cfg = cfg or BTConfig()
    c = cfg.costs
    rng = np.random.default_rng(cfg.seed)
    sig = strat.generate(df)
    o, h, l, cl, v = (df[k].to_numpy(float) for k in ("open", "high", "low", "close", "volume"))
    entry, exit_, sd = sig["entry"].to_numpy(), sig["exit"].to_numpy(), sig["stop_dist"].to_numpy(float)
    n = len(df)
    cash, qty, stop, entry_px, entry_cost, entry_i = cfg.initial_capital, 0.0, 0.0, 0.0, 0.0, -1
    eq = np.empty(n)
    held = np.zeros(n, dtype=bool)
    trades = []
    lat = max(1, c.latency_bars)

    def cost_of(notional, leg="exit"):
        fee_bps = (c.entry_fee_bps if leg == "entry" else c.exit_fee_bps)
        fee_bps = c.fee_bps if fee_bps is None else fee_bps
        var = notional * (c.spread_bps / 2 + c.slippage_bps + c.fx_bps) / 1e4
        return var + max(c.min_fee, notional * fee_bps / 1e4)

    pending_entry = pending_exit = -1
    for i in range(n):
        # 1) execute pending orders at today's open
        if qty > 0 and pending_exit == i:
            px = o[i]
            notional = qty * px
            fee = cost_of(notional)
            cash += notional - fee
            pnl = notional - fee - (qty * entry_px + entry_cost)
            trades.append({"entry_i": entry_i, "exit_i": i, "entry": entry_px, "exit": px, "qty": qty, "pnl": pnl,
                           "ret": pnl / (qty * entry_px + entry_cost), "costs": fee + entry_cost, "reason": "signal"})
            qty, pending_exit = 0.0, -1
        if qty == 0 and pending_entry == i and not np.isnan(sd[i - lat]) and sd[i - lat] > 0:
            if rng.random() >= c.fail_prob:
                equity_now = cash
                risk_q = equity_now * cfg.risk_pct / sd[i - lat]
                cap_q = equity_now * cfg.max_position_pct / o[i]
                vol_q = v[i - 1] * c.participation if i > 0 else 0
                q = float(np.floor(min(risk_q, cap_q, vol_q) / cfg.lot_size) * cfg.lot_size)
                if q >= cfg.lot_size:
                    px = o[i]
                    fee = cost_of(q * px, "entry")
                    if q * px + fee <= cash:
                        cash -= q * px + fee
                        qty, entry_px, entry_cost, entry_i = q, px, fee, i
                        stop = px - sd[i - lat]
            pending_entry = -1
        # 2) intrabar stop
        if qty > 0 and l[i] <= stop:
            px = min(o[i], stop)  # gap through stop -> fill at open
            notional = qty * px
            fee = cost_of(notional)
            cash += notional - fee
            pnl = notional - fee - (qty * entry_px + entry_cost)
            trades.append({"entry_i": entry_i, "exit_i": i, "entry": entry_px, "exit": px, "qty": qty, "pnl": pnl,
                           "ret": pnl / (qty * entry_px + entry_cost), "costs": fee + entry_cost, "reason": "stop"})
            qty, pending_exit = 0.0, -1
        # 3) signals at close -> schedule for i+lat
        if i + lat < n:
            if qty > 0 and exit_[i]:
                pending_exit = i + lat
            elif qty == 0 and entry[i] and pending_entry < 0 and i + lat >= trade_from:
                pending_entry = i + lat
        if liquidate_at_end and i == n - 1 and qty > 0:
            px = cl[i]
            notional = qty * px
            fee = cost_of(notional)
            cash += notional - fee
            pnl = notional - fee - (qty * entry_px + entry_cost)
            trades.append({"entry_i": entry_i, "exit_i": i, "entry": entry_px, "exit": px, "qty": qty, "pnl": pnl,
                           "ret": pnl / (qty * entry_px + entry_cost), "costs": fee + entry_cost, "reason": "segment_end"})
            qty = 0.0
        eq[i] = cash + qty * cl[i]
        held[i] = qty > 0
    equity = pd.Series(eq, index=df.index)
    tdf = pd.DataFrame(trades)
    if len(tdf):
        tdf["entry_ts"] = df.index[tdf["entry_i"]]
        tdf["exit_ts"] = df.index[tdf["exit_i"]]
    else:
        tdf = pd.DataFrame(columns=["entry_i", "exit_i", "entry", "exit", "qty", "pnl", "ret", "costs", "reason"])
    m = _metrics(equity, tdf, cfg.initial_capital, cfg.periods_per_year)
    m["time_in_market"] = float(held.mean())
    return BTResult(equity, tdf, m)


def buy_and_hold(df: pd.DataFrame, cfg: BTConfig | None = None) -> dict:
    cfg = cfg or BTConfig()
    c = cfg.costs
    px0 = df["open"].iloc[0]
    q = np.floor(cfg.initial_capital * 0.99 / px0 / cfg.lot_size) * cfg.lot_size
    fee = max(c.min_fee, q * px0 * (c.entry_fee_bps if c.entry_fee_bps is not None else c.fee_bps) / 1e4) + q * px0 * (c.spread_bps / 2 + c.slippage_bps) / 1e4
    cash = cfg.initial_capital - q * px0 - fee
    equity = cash + q * df["close"]
    return _metrics(equity, pd.DataFrame(columns=["pnl", "ret", "costs"]), cfg.initial_capital, cfg.periods_per_year) | {"equity": equity}
