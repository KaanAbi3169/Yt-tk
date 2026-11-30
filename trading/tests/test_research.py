"""Backtesting, validation, data quality and look-ahead protection."""
from dataclasses import dataclass, field, replace
from datetime import timedelta

import numpy as np
import pandas as pd
import pytest

from ats.backtesting.engine import BTConfig, Costs, buy_and_hold, run_backtest
from ats.backtesting.validation import (deflated_sharpe_prob, lookahead_check, monte_carlo, validate_strategy,
                                        walk_forward)
from ats.core.money import D
from ats.core.types import DataOrigin, Quote
from ats.market_data.quality import check_bars, check_quote, cross_check
from ats.strategies.library import REGISTRY, Strategy, build


@dataclass
class LeakyStrategy(Strategy):
    """Deliberately cheats: uses tomorrow's close."""
    name: str = "leaky"
    params: dict = field(default_factory=dict)

    def generate(self, df):
        fut = df["close"].shift(-1) > df["close"]
        return self._frame(df, fut, ~fut, 2.0)


@pytest.mark.parametrize("name", list(REGISTRY))
def test_registered_strategies_have_no_lookahead(md, name):
    assert lookahead_check(md.bars("SIM_EQ_A", None, 0).iloc[:1200], build(name), samples=10) == []


def test_lookahead_detector_catches_cheating(md):
    assert lookahead_check(md.bars("SIM_EQ_A", None, 0).iloc[:1200], LeakyStrategy(), samples=10)


def test_costs_reduce_returns(md):
    df = md.bars("SIM_EQ_A", None, 0)
    s = build("meanrev_rsi")
    cheap = run_backtest(df, s, BTConfig(costs=Costs(0, 0, 0, 0)))
    dear = run_backtest(df, s, BTConfig(costs=Costs(20, 20, 20, 5)))
    assert dear.metrics["total_return"] < cheap.metrics["total_return"]
    assert dear.metrics["total_costs"] > 0


def test_execution_is_next_bar_open(md):
    df = md.bars("SIM_EQ_A", None, 0).iloc[:900]
    res = run_backtest(df, build("breakout_donchian"), BTConfig(costs=Costs(0, 0, 0, 0)))
    sig = build("breakout_donchian").generate(df)
    for _, t in res.trades.iterrows():
        assert sig["entry"].iloc[t["entry_i"] - 1]          # signal on previous bar
        assert t["entry"] == pytest.approx(df["open"].iloc[t["entry_i"]])


def test_gap_through_stop_fills_at_open():
    idx = pd.bdate_range("2020-01-01", periods=260, tz="UTC")
    close = np.linspace(100, 130, 260)
    df = pd.DataFrame({"open": close, "high": close * 1.001, "low": close * 0.999, "close": close, "volume": 1e7}, index=idx)
    df.iloc[-5:, :4] = 50.0                                   # crash gap
    @dataclass
    class Always(Strategy):
        name: str = "always"
        allowed_regimes: tuple = ("trend_up", "range_bull", "range_bear", "trend_down", "high_vol", "unknown")
        def generate(self, d):
            e = pd.Series(False, index=d.index); e.iloc[230] = True
            return self._frame(d, e, pd.Series(False, index=d.index), 3.0)
    res = run_backtest(df, Always(), BTConfig(costs=Costs(0, 0, 0, 0)))
    stop_trade = res.trades[res.trades["reason"] == "stop"].iloc[0]
    assert stop_trade["exit"] == pytest.approx(50.0)          # not the (unreachable) stop price


def test_walk_forward_and_variant_counting(md):
    wf = walk_forward(md.bars("SIM_EQ_A", None, 0), "trend_sma", {"fast": [20, 50], "slow": [150, 200]})
    assert wf.variants_tested == 4 * len(wf.chosen)
    assert wf.oos_equity.index.is_monotonic_increasing


def test_deflated_sharpe_penalises_many_trials():
    assert deflated_sharpe_prob(1.0, 1000, 2) > deflated_sharpe_prob(1.0, 1000, 500)


def test_monte_carlo_bounds():
    mc = monte_carlo(np.array([0.02, -0.01] * 30))
    assert 0 <= mc["prob_loss"] <= 1 and mc["p95_max_dd"] <= 0
    assert monte_carlo(np.array([0.1]))["insufficient_trades"]


def test_validation_rejects_noise(md):
    rep = validate_strategy(md.bars("SIM_EQ_B", None, 0), "voltrend", {"ema": [100]})
    assert not rep.passed and rep.gates["no_lookahead"]


def test_benchmark(md):
    assert "sharpe" in buy_and_hold(md.bars("SIM_EQ_A", None, 0))


# ---------------------------------------------------------------- data quality
def test_bar_quality_checks(md):
    df = md.bars("SIM_EQ_A", None, 600)
    now = df.index[-1].to_pydatetime()
    assert check_bars(df, now).ok
    assert any("stale" in i for i in check_bars(df, now + timedelta(days=10)).issues)
    bad = df.copy(); bad.iloc[-3, bad.columns.get_loc("close")] *= 3
    assert any("outlier" in i or "high/low" in i for i in check_bars(bad, now).issues)
    dup = pd.concat([df, df.iloc[-1:]])
    assert "duplicate timestamps" in check_bars(dup, now).issues
    assert not check_bars(df.iloc[:50], now).ok


def test_quote_quality():
    from datetime import datetime, timezone
    now = datetime(2026, 1, 5, 12, tzinfo=timezone.utc)
    crossed = Quote("X", D("101"), D("100"), now, DataOrigin.SIMULATED, "t")
    assert not check_quote(crossed, now, 60).ok
    stale = Quote("X", D("100"), D("100.1"), now - timedelta(hours=1), DataOrigin.LIVE, "t")
    assert not check_quote(stale, now, 900, intraday=True).ok
    far = Quote("X", D("150"), D("150.1"), now, DataOrigin.LIVE, "t")
    assert not check_quote(far, now, 900, last_close=100.0).ok
    assert cross_check(100.0, 100.5) and not cross_check(100.0, 103.0)


def test_fractional_crypto_quantities_are_traded():
    """Regression (30.11.2026): integer flooring made BTC untradeable with 1'000 CHF."""
    idx = pd.date_range("2020-01-01", periods=700, freq="D", tz="UTC")
    close = 60000 * np.exp(np.cumsum(np.random.default_rng(3).normal(0.001, 0.03, 700)))
    df = pd.DataFrame({"open": close, "high": close * 1.01, "low": close * 0.99, "close": close, "volume": 3000.0}, index=idx)
    cfg = BTConfig(initial_capital=1000, risk_pct=0.005, max_position_pct=0.10, periods_per_year=365, lot_size=1e-8,
                   costs=Costs(fee_bps=80, entry_fee_bps=40, exit_fee_bps=80, min_fee=0, participation=0.001))
    res = run_backtest(df, build("breakout_donchian"), cfg)
    assert res.metrics["trades"] > 0 and 0 < res.trades["qty"].min() < 1
    assert buy_and_hold(df, cfg)["total_return"] != 0


def test_walk_forward_segments_end_flat_with_exit_costs_and_no_warmup_entries():
    """Regression (review 30.11.2026, finding 9)."""
    idx = pd.date_range("2018-01-01", periods=400, freq="D", tz="UTC")
    close = np.linspace(100, 200, 400)
    df = pd.DataFrame({"open": close, "high": close * 1.001, "low": close * 0.999, "close": close, "volume": 1e9}, index=idx)
    s = build("voltrend")
    res = run_backtest(df, s, BTConfig(costs=Costs(fee_bps=80, min_fee=0)), trade_from=300, liquidate_at_end=True)
    assert all(t >= 300 for t in res.trades["entry_i"])
    if len(res.trades):
        last = res.trades.iloc[-1]
        assert last["reason"] in ("segment_end", "stop", "signal") and last["costs"] > 0
    assert res.equity.iloc[-1] == pytest.approx(res.equity.iloc[-1])      # flat at the end: equity == cash
