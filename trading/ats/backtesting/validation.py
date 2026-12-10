"""Strategy validation pipeline and objective promotion criteria.

A strategy may only move SHADOW -> PAPER -> (owner approval) -> LIVE if it passes ALL gates.
The development data (in-sample) is never used for the final evaluation: walk-forward
selects parameters on train windows, and only out-of-sample segments are scored.
"""
from __future__ import annotations

import itertools
import math
import numbers
from dataclasses import dataclass, field

import numpy as np
import pandas as pd

from ats.backtesting.engine import BTConfig, buy_and_hold, run_backtest
from ats.strategies.library import Strategy, build


# ---------------------------------------------------------------- look-ahead
def lookahead_check(df: pd.DataFrame, strat: Strategy, samples: int = 25, seed: int = 0) -> list[str]:
    """Recompute signals on truncated history; any difference at the truncation point means
    the strategy used future data."""
    full = strat.generate(df)
    rng = np.random.default_rng(seed)
    idx = rng.integers(260, len(df) - 1, samples)
    problems = []
    for t in idx:
        part = strat.generate(df.iloc[: t + 1]).iloc[-1]
        ref = full.iloc[t]
        for col in ("entry", "exit"):
            if bool(part[col]) != bool(ref[col]):
                problems.append(f"{col} differs at {df.index[t].date()}")
        if not (np.isnan(part["stop_dist"]) and np.isnan(ref["stop_dist"])) and not np.isclose(part["stop_dist"], ref["stop_dist"], rtol=1e-6):
            problems.append(f"stop_dist differs at {df.index[t].date()}")
    return problems


# ---------------------------------------------------------------- walk-forward
def param_grid(grid: dict) -> list[dict]:
    keys = list(grid)
    return [dict(zip(keys, vals)) for vals in itertools.product(*grid.values())]


@dataclass
class WalkForwardResult:
    oos_equity: pd.Series
    oos_trades: pd.DataFrame
    chosen: list[dict]
    variants_tested: int
    metrics: dict


def walk_forward(df: pd.DataFrame, strat_name: str, grid: dict, cfg: BTConfig | None = None,
                 train_bars: int = 756, test_bars: int = 252, warmup: int = 260) -> WalkForwardResult:
    cfg = cfg or BTConfig()
    combos = param_grid(grid)
    chunks, trades, chosen = [], [], []
    capital = cfg.initial_capital
    start = 0
    while start + train_bars + test_bars <= len(df):
        train = df.iloc[start: start + train_bars]
        best, best_score = None, -math.inf
        for p in combos:
            m = run_backtest(train, build(strat_name, **p), cfg).metrics
            score = m["sharpe"] if m["trades"] >= 5 else -math.inf
            if score > best_score:
                best, best_score = p, score
        best = best or combos[0]
        chosen.append(best)
        # test segment includes warm-up bars before it, but only test bars are scored
        seg = df.iloc[max(0, start + train_bars - warmup): start + train_bars + test_bars]
        from dataclasses import replace as _replace
        seg_cfg = _replace(cfg, initial_capital=capital)    # keep ALL settings (lot size, fees, ppy)
        warm_n = (start + train_bars) - max(0, start + train_bars - warmup)
        # no entries during warm-up; open positions are closed (with costs) at the segment end
        res = run_backtest(seg, build(strat_name, **best), seg_cfg, trade_from=warm_n, liquidate_at_end=True)
        test_idx = df.index[start + train_bars: start + train_bars + test_bars]
        eq = res.equity.loc[test_idx]
        warm_eq = res.equity.loc[: test_idx[0]].iloc[:-1]
        # rebase so the warm-up period has no influence on the scored segment
        base = warm_eq.iloc[-1] if len(warm_eq) else capital
        eq = eq / base * capital
        chunks.append(eq)
        t = res.trades
        if len(t):
            trades.append(t[t["entry_ts"] >= test_idx[0]])
        capital = float(eq.iloc[-1])
        start += test_bars
    if not chunks:
        raise ValueError("not enough data for walk-forward")
    oos = pd.concat(chunks)
    tdf = pd.concat(trades) if trades else pd.DataFrame(columns=["pnl", "ret", "costs"])
    from ats.backtesting.engine import _metrics
    return WalkForwardResult(oos, tdf, chosen, len(combos) * len(chunks), _metrics(oos, tdf, cfg.initial_capital, cfg.periods_per_year))


# ---------------------------------------------------------------- robustness
def monte_carlo(trade_returns: np.ndarray, n_sims: int = 2000, risk_frac: float = 0.10, seed: int = 0) -> dict:
    """Bootstrap trade order/selection; returns distribution of final return and max DD."""
    if len(trade_returns) < 10:
        return {"insufficient_trades": True}
    rng = np.random.default_rng(seed)
    finals, dds = [], []
    for _ in range(n_sims):
        sample = rng.choice(trade_returns, size=len(trade_returns), replace=True)
        eq = np.cumprod(1 + sample * risk_frac)
        finals.append(eq[-1] - 1)
        dds.append((eq / np.maximum.accumulate(eq) - 1).min())
    return {"p05_return": float(np.percentile(finals, 5)), "median_return": float(np.median(finals)),
            "p95_max_dd": float(np.percentile(dds, 5)), "prob_loss": float(np.mean(np.array(finals) < 0))}


def sensitivity(df: pd.DataFrame, strat_name: str, base: dict, cfg: BTConfig | None = None, pct: float = 0.2) -> dict:
    """Perturb each integer/float parameter by +-pct; robust strategies degrade gracefully."""
    out = {}
    base_sh = run_backtest(df, build(strat_name, **base), cfg).metrics["sharpe"]
    for k, v in base.items():
        for f in (1 - pct, 1 + pct):
            nv = type(v)(round(v * f)) if isinstance(v, int) else v * f
            out[f"{k}={nv}"] = run_backtest(df, build(strat_name, **{**base, k: nv}), cfg).metrics["sharpe"]
    vals = list(out.values())
    return {"base_sharpe": base_sh, "min_sharpe": float(min(vals)), "variants": out,
            "stable": bool(min(vals) > 0 and min(vals) >= 0.5 * base_sh) if base_sh > 0 else False}


def stress(df: pd.DataFrame, strat: Strategy, cfg: BTConfig) -> dict:
    """Cost x3, latency 2 bars, 10% order failures."""
    from dataclasses import replace
    c = cfg.costs
    s = replace(c, spread_bps=c.spread_bps * 3, slippage_bps=c.slippage_bps * 3, latency_bars=2, fail_prob=0.10,
                entry_fee_bps=c.exit_fee_bps if c.exit_fee_bps is not None else c.entry_fee_bps)  # maker fails -> taker
    return run_backtest(df, strat, replace(cfg, costs=s)).metrics


def deflated_sharpe_prob(sharpe_annual: float, n_obs: int, n_trials: int, skew: float = 0.0, kurt: float = 3.0,
                         ppy: int = 252) -> float:
    """Bailey & Lopez de Prado (2014) Deflated Sharpe Ratio: probability that the true SR > 0
    after correcting for the number of variants tried (selection bias)."""
    from statistics import NormalDist
    N = NormalDist()
    sr = sharpe_annual / math.sqrt(ppy)
    if n_obs < 30:
        return 0.0
    emc = 0.5772156649
    var_sr = 1.0 / n_obs
    sr0 = math.sqrt(var_sr) * ((1 - emc) * N.inv_cdf(1 - 1 / max(n_trials, 2)) + emc * N.inv_cdf(1 - 1 / (max(n_trials, 2) * math.e)))
    denom = math.sqrt(max(1e-12, 1 - skew * sr + (kurt - 1) / 4 * sr ** 2))
    return float(N.cdf((sr - sr0) * math.sqrt(n_obs - 1) / denom))


# ---------------------------------------------------------------- promotion
@dataclass
class PromotionCriteria:
    min_oos_trades: int = 30
    min_oos_sharpe: float = 0.5
    min_profit_factor: float = 1.2
    max_oos_drawdown: float = -0.15
    min_deflated_sharpe_prob: float = 0.90
    mc_max_prob_loss: float = 0.25
    must_beat_benchmark_risk_adjusted: bool = True
    min_paper_days: int = 60
    min_shadow_days: int = 20


@dataclass
class ValidationReport:
    strategy: str
    passed: bool
    gates: dict = field(default_factory=dict)
    details: dict = field(default_factory=dict)


def validate_strategy(df: pd.DataFrame, strat_name: str, grid: dict, cfg: BTConfig | None = None,
                      crit: PromotionCriteria | None = None, total_variants_tested: int | None = None,
                      train_bars: int = 756, test_bars: int = 252,
                      pooled_oos_trades: int | None = None,
                      effective_dsr_prob: float | None = None) -> ValidationReport:
    """Validate one strategy on one instrument.

    Owner-approved pooled mode (Iteration 3). Both pooled arguments must be given together or
    not at all (mixed mode is refused):
      - pooled_oos_trades: the oos_trades gate counts pooled trades across instruments.
      - effective_dsr_prob: the deflated_sharpe gate uses this correlation-corrected value
        from pooled_diagnostic instead of the naive per-instrument DSR. Must be finite, 0..1.
    Scope of the pooled mode: only the trade count and the DSR are pooled. oos_sharpe,
    profit_factor, max_drawdown and the benchmark gate remain single-instrument values.
    With both None, behaviour is unchanged.
    """
    if (pooled_oos_trades is None) != (effective_dsr_prob is None):
        raise ValueError("pooled_oos_trades and effective_dsr_prob must be given together (mixed mode refused)")
    if pooled_oos_trades is not None:
        if isinstance(pooled_oos_trades, bool) or not isinstance(pooled_oos_trades, numbers.Integral) or pooled_oos_trades < 0:
            raise ValueError("pooled_oos_trades must be a non-negative int")
        pooled_oos_trades = int(pooled_oos_trades)
        # Strict type check: bool is an int subclass and would silently become 1.0 (fail-open).
        if (effective_dsr_prob is None or isinstance(effective_dsr_prob, bool)
                or not isinstance(effective_dsr_prob, numbers.Real)
                or not math.isfinite(float(effective_dsr_prob)) or not 0.0 <= float(effective_dsr_prob) <= 1.0):
            raise ValueError("effective_dsr_prob must be a finite real number within [0, 1] (bool refused)")
        effective_dsr_prob = float(effective_dsr_prob)
    cfg, crit = cfg or BTConfig(), crit or PromotionCriteria()
    probe = build(strat_name, **param_grid(grid)[0])
    la = lookahead_check(df, probe)
    wf = walk_forward(df, strat_name, grid, cfg, train_bars, test_bars)
    m = wf.metrics
    n_trials = total_variants_tested or wf.variants_tested
    rets = wf.oos_equity.pct_change().dropna()
    dsr = deflated_sharpe_prob(m["sharpe"], len(rets), n_trials, float(rets.skew()), float(rets.kurt() + 3), cfg.periods_per_year)
    pooled_mode = pooled_oos_trades is not None
    if pooled_mode:
        dsr = float(effective_dsr_prob)
    trades_for_gate = pooled_oos_trades if pooled_mode else m["trades"]
    mc = monte_carlo(wf.oos_trades["ret"].to_numpy(float)) if len(wf.oos_trades) else {"insufficient_trades": True}
    bh = buy_and_hold(df.loc[wf.oos_equity.index], cfg)
    last_params = wf.chosen[-1]
    sens = sensitivity(df.loc[wf.oos_equity.index[0]:], strat_name, last_params, cfg)
    st = stress(df, build(strat_name, **last_params), cfg)
    gates = {
        "no_lookahead": not la,
        "oos_trades": trades_for_gate >= crit.min_oos_trades,
        "oos_sharpe": m["sharpe"] >= crit.min_oos_sharpe,
        "profit_factor": m["profit_factor"] >= crit.min_profit_factor,
        "max_drawdown": m["max_drawdown"] >= crit.max_oos_drawdown,
        "deflated_sharpe": dsr >= crit.min_deflated_sharpe_prob,
        "monte_carlo": (not mc.get("insufficient_trades")) and mc["prob_loss"] <= crit.mc_max_prob_loss,
        "beats_benchmark_risk_adj": (m["sharpe"] > bh["sharpe"]) or not crit.must_beat_benchmark_risk_adjusted,
        "parameter_stability": sens["stable"],
        "survives_stress": st["total_return"] > 0,
    }
    return ValidationReport(strat_name, all(gates.values()), gates, {
        "oos_metrics": m, "benchmark": {k: v for k, v in bh.items() if k != "equity"}, "deflated_sharpe_prob": dsr,
        "pooled_mode": pooled_mode,
        "gate_trades": trades_for_gate, "instrument_trades": m["trades"],
        "dsr_source": "pooled_effective" if pooled_mode else "naive_per_instrument",
        "variants_tested": n_trials, "monte_carlo": mc, "sensitivity": {k: v for k, v in sens.items() if k != "variants"},
        "stress": st, "lookahead_problems": la, "chosen_params": wf.chosen,
        "note": "Paper (>= %d d) and shadow (>= %d d) trading still required after these gates." % (crit.min_paper_days, crit.min_shadow_days),
    })
