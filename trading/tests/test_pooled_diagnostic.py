"""Pooled diagnostic: contract, honest correlation correction, and no gate change."""
import numpy as np
import pandas as pd
import pytest

from ats.backtesting.engine import BTConfig, Costs
from ats.research.pooled_diagnostic import _pf, pooled_diagnostic


def _series(seed, n=1400, drift=0.0004, vol=0.02, common=None):
    rng = np.random.default_rng(seed)
    shock = rng.normal(0, vol, n)
    if common is not None:
        shock = 0.5 * shock + 0.5 * common                 # induce cross-asset correlation
    close = 100 * np.exp(np.cumsum(drift + shock))
    idx = pd.date_range("2019-01-01", periods=n, freq="D", tz="UTC")
    return pd.DataFrame({"open": close, "high": close * 1.01, "low": close * 0.99,
                         "close": close, "volume": 1000.0}, index=idx)


def _cfg():
    return BTConfig(initial_capital=1000.0, periods_per_year=365, lot_size=1e-8,
                    costs=Costs(spread_bps=2, slippage_bps=5, fee_bps=80, min_fee=0.0, fx_bps=20,
                                entry_fee_bps=40, exit_fee_bps=80, participation=0.001))


GRID = {"entry_n": [20], "exit_n": [10]}


def test_report_contract_and_trade_count_is_sum_of_instruments():
    common = np.random.default_rng(9).normal(0, 0.02, 1400)
    data = {"A": _series(1, common=common), "B": _series(2, common=common)}
    rep = pooled_diagnostic(data, "cand_breakout_fast", GRID, _cfg(), train_bars=500, test_bars=300)
    assert set(rep.per_symbol) == {"A", "B"}
    assert rep.pooled_trades == sum(v["trades"] for v in rep.per_symbol.values())
    assert rep.n_variants > 0 and rep.n_daily_obs > 0


def test_effective_n_is_never_larger_than_naive_n_for_correlated_assets():
    common = np.random.default_rng(9).normal(0, 0.02, 1400)
    data = {"A": _series(1, common=common), "B": _series(2, common=common), "C": _series(3, common=common)}
    rep = pooled_diagnostic(data, "cand_breakout_fast", GRID, _cfg(), train_bars=500, test_bars=300)
    assert rep.mean_pairwise_corr > 0.2                      # the induced correlation is visible
    assert rep.n_eff <= rep.n_daily_obs + 1e-9               # correction never inflates the sample
    assert rep.dsr_effective <= rep.dsr_naive + 1e-9         # so it never inflates the probability


def test_single_instrument_has_no_pooling_correction():
    rep = pooled_diagnostic({"A": _series(1)}, "cand_breakout_fast", GRID, _cfg(), train_bars=500, test_bars=300)
    assert rep.n_eff == rep.n_daily_obs


def test_empty_input_is_refused():
    with pytest.raises(ValueError):
        pooled_diagnostic({}, "cand_breakout_fast", GRID, _cfg())


def test_profit_factor_helper():
    assert _pf(np.array([0.1, -0.05])) == pytest.approx(2.0)
    assert np.isnan(_pf(np.array([0.0])))
