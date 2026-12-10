"""Pooled multi-instrument diagnostic for one rule (RESEARCH ONLY — proposal, not wired).

Iteration 3 hypothesis: a single instrument on daily data yields too few OOS trades for the
`oos_trades` and `deflated_sharpe` gates. Pooling the SAME rule across instruments gives more
trades. Crypto assets are strongly correlated, so pooling daily returns OVERSTATES the independent
sample size. This module therefore reports two numbers side by side:

  * naive pooled DSR  — uses the raw number of pooled daily observations (INVALID as evidence)
  * effective pooled DSR — uses n_eff = N / (1 + (N-1) * rho_mean), the design-effect correction

It does NOT change any promotion gate and does NOT promote anything. The production gates in
ats/backtesting/validation.py stay as they are; whether pooled evidence may count toward a gate is an
owner decision (see reports/optimization_iteration_3_proposal_pooled.md).
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field

import numpy as np
import pandas as pd

from ats.backtesting.validation import deflated_sharpe_prob, walk_forward


@dataclass
class PooledReport:
    strategy: str
    per_symbol: dict = field(default_factory=dict)      # sym -> {trades, sharpe, profit_factor}
    pooled_trades: int = 0
    pooled_sharpe: float = float("nan")                 # equal-weight daily portfolio
    pooled_profit_factor: float = float("nan")          # over all pooled trade returns
    mean_trade_return: float = float("nan")
    mean_pairwise_corr: float = float("nan")
    n_daily_obs: int = 0
    n_eff: float = float("nan")
    dsr_naive: float = float("nan")
    dsr_effective: float = float("nan")
    n_variants: int = 0

    def summary(self) -> dict:
        return {k: v for k, v in self.__dict__.items() if k != "per_symbol"}


MIN_EFFECTIVE_N = 30


def effective_dsr(pooled_sharpe: float, n_eff: float, n_variants: int, skew: float, kurt: float,
                  ppy: int) -> float:
    """Correlation-corrected DSR. NaN when the effective sample is below MIN_EFFECTIVE_N.

    No clamping: raising a small effective N to 30 would inflate the probability, which is
    the opposite of the correction this module exists to make.
    """
    if not np.isfinite(n_eff) or n_eff < MIN_EFFECTIVE_N:
        return float("nan")
    return float(deflated_sharpe_prob(pooled_sharpe, int(round(n_eff)), n_variants, skew, kurt, ppy))


def _pf(rets: np.ndarray) -> float:
    gains = rets[rets > 0].sum()
    losses = -rets[rets < 0].sum()
    return float(gains / losses) if losses > 0 else float("inf") if gains > 0 else float("nan")


def pooled_diagnostic(data: dict[str, pd.DataFrame], strategy: str, grid: dict, cfg,
                      train_bars: int = 730, test_bars: int = 365) -> PooledReport:
    """Run the real walk-forward per instrument with the SAME grid, then pool the OOS results."""
    if not data:
        raise ValueError("no instrument data supplied")
    from ats.research.validate_candidates import register_candidates
    register_candidates()                               # in-process only, same as the harness
    per, rets, trade_rets = {}, {}, []
    n_variants = 0
    for sym, df in data.items():
        wf = walk_forward(df, strategy, grid, cfg, train_bars, test_bars)
        r = wf.oos_equity.pct_change().dropna()
        rets[sym] = r
        tr = wf.oos_trades["ret"].to_numpy(float) if len(wf.oos_trades) else np.array([])
        trade_rets.append(tr)
        per[sym] = {"trades": int(len(tr)), "sharpe": float(wf.metrics["sharpe"]),
                    "profit_factor": float(wf.metrics["profit_factor"])}
        n_variants += wf.variants_tested
    ppy = cfg.periods_per_year

    panel = pd.concat(rets, axis=1)                     # aligned daily OOS returns per instrument
    port = panel.mean(axis=1, skipna=True).dropna()      # equal-weight portfolio of active instruments
    sd = port.std()
    pooled_sharpe = float(port.mean() / sd * math.sqrt(ppy)) if sd and sd > 0 else float("nan")

    all_tr = np.concatenate(trade_rets) if trade_rets else np.array([])
    corr = panel.corr().to_numpy()
    k = corr.shape[0]
    off = corr[~np.eye(k, dtype=bool)] if k > 1 else np.array([np.nan])
    rho = float(np.nanmean(off)) if k > 1 else 1.0
    n_obs = int(len(port))
    n_eff = n_obs / (1 + (k - 1) * rho) if k > 1 and rho < 1 else float(n_obs)

    skew = float(port.skew()) if n_obs > 2 else 0.0
    kurt = float(port.kurt() + 3) if n_obs > 3 else 3.0
    dsr_naive = deflated_sharpe_prob(pooled_sharpe, n_obs, n_variants, skew, kurt, ppy)
    dsr_eff = effective_dsr(pooled_sharpe, n_eff, n_variants, skew, kurt, ppy)

    return PooledReport(
        strategy=strategy, per_symbol=per, pooled_trades=int(len(all_tr)),
        pooled_sharpe=pooled_sharpe, pooled_profit_factor=_pf(all_tr),
        mean_trade_return=float(all_tr.mean()) if len(all_tr) else float("nan"),
        mean_pairwise_corr=rho, n_daily_obs=n_obs, n_eff=float(n_eff),
        dsr_naive=float(dsr_naive), dsr_effective=float(dsr_eff), n_variants=n_variants,
    )
