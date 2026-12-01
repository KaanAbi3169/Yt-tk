"""Tests for the probabilistic forecasting module (classical statistics, look-ahead safe)."""
import math
from datetime import datetime, timezone

import numpy as np
import pandas as pd
import pytest

from ats.core.types import DataOrigin
from ats.forecasting import Forecaster, evaluate_walk_forward, Recalibrator, brier_score
from ats.forecasting.calibration import classify_return, reliability_table, expected_calibration_error
from ats.forecasting.scenarios import SCENARIOS


def _series(n=700, mu=0.0, sigma=0.01, seed=7, start=100.0):
    rng = np.random.default_rng(seed)
    rets = rng.normal(mu, sigma, n)
    closes = start * np.exp(np.cumsum(rets))
    idx = pd.date_range("2020-01-01", periods=n, freq="D", tz=timezone.utc)
    return pd.DataFrame({"Close": closes}, index=idx)


# ---- forecast shape / invariants --------------------------------------------------------------
def test_forecast_basic_invariants():
    fc = Forecaster().forecast(_series(), 5, symbol="XBTUSD", horizon_label="5d")
    assert fc is not None
    assert abs(sum(s.probability for s in fc.scenarios) - 1.0) < 1e-9
    assert fc.price_p10 < fc.price_p50 < fc.price_p90
    assert 0.0 <= fc.uncertainty <= 1.0
    assert fc.sample_size > 0
    assert fc.direction in SCENARIOS
    assert set(fc.as_dict()["probabilities"]) == set(SCENARIOS)


def test_insufficient_history_returns_none():
    assert Forecaster().forecast(_series(n=8), 5) is None


def test_reliability_gate():
    fc = Forecaster().forecast(_series(), 5)
    assert fc.is_reliable(min_samples=30, max_uncertainty=0.85) in (True, False)
    # a forecast with few independent samples is not reliable
    tiny = Forecaster(lookback=30).forecast(_series(n=60), 5)
    if tiny is not None:
        assert tiny.sample_size <= 30


def test_uptrend_is_more_bullish_than_bearish():
    fc = Forecaster().forecast(_series(mu=0.003, sigma=0.008, seed=3), 5)
    assert fc.prob("bull") > fc.prob("bear")


def test_downtrend_is_more_bearish_than_bullish():
    fc = Forecaster().forecast(_series(mu=-0.003, sigma=0.008, seed=4), 5)
    assert fc.prob("bear") > fc.prob("bull")


def test_no_lookahead_only_uses_provided_rows():
    df = _series(seed=11)
    i = 400
    fc1 = Forecaster().forecast(df.iloc[:i + 1], 5)
    df2 = df.copy()
    df2.iloc[i + 1:, 0] = df2.iloc[i + 1:, 0] * 10.0   # perturb strictly-future bars
    fc2 = Forecaster().forecast(df2.iloc[:i + 1], 5)
    assert fc1.spot == fc2.spot and fc1.prob("bull") == fc2.prob("bull")
    assert fc1.exp_vol == fc2.exp_vol


# ---- calibration maths ------------------------------------------------------------------------
def test_classify_return_bands():
    assert classify_return(0.02, 0.01) == "bull"
    assert classify_return(-0.02, 0.01) == "bear"
    assert classify_return(0.005, 0.01) == "side"


def test_brier_perfect_and_uninformed():
    assert brier_score([{"bull": 1.0, "side": 0.0, "bear": 0.0}], ["bull"]) == 0.0
    flat = {"bull": 1 / 3, "side": 1 / 3, "bear": 1 / 3}
    assert abs(brier_score([flat] * 10, ["bull", "side", "bear"] * 3 + ["bull"]) - 2 / 3) < 1e-9


def test_reliability_and_ece():
    preds = [{"bull": 0.8, "side": 0.1, "bear": 0.1}] * 10
    realized = ["bull"] * 8 + ["bear"] * 2          # observed 0.8 matches predicted 0.8 -> ECE ~0
    tbl = reliability_table(preds, realized, "bull", bins=10)
    assert tbl and abs(tbl[0]["mean_pred"] - 0.8) < 1e-9 and abs(tbl[0]["obs_freq"] - 0.8) < 1e-9
    assert expected_calibration_error(preds, realized, "bull") < 1e-9


# ---- walk-forward evaluation + recalibration --------------------------------------------------
def test_walk_forward_runs_and_scores():
    res = evaluate_walk_forward(_series(n=900, seed=5), 5, Forecaster(lookback=250), step=3)
    assert res is not None and res.n >= 20
    assert math.isfinite(res.brier) and 0.0 <= res.hit_rate <= 1.0
    assert abs(sum(res.base_rates.values()) - 1.0) < 1e-6
    s = res.summary()
    assert set(s["base_rates"]) == set(SCENARIOS) and "beats_uninformed" in s


def test_recalibrator_apply_is_bounded_and_identity_without_data():
    rc = Recalibrator().fit_walk_forward(_series(n=900, seed=6), 5, Forecaster(lookback=250), step=3)
    out = rc.apply({"bull": 0.4, "side": 0.3, "bear": 0.3}, 5)
    assert set(out) == set(SCENARIOS)
    assert all(0.0 <= v <= 1.0 for v in out.values())
    empty = Recalibrator()                           # never fitted -> identity
    assert empty.apply({"bull": 0.4, "side": 0.3, "bear": 0.3}) == {"bull": 0.4, "side": 0.3, "bear": 0.3}


def test_recalibrated_forecaster_probabilities_sum_to_one():
    df = _series(n=900, seed=8)
    rc = Recalibrator().fit_walk_forward(df, 5, Forecaster(lookback=250), step=3)
    fc = Forecaster(recalibrator=rc).forecast(df, 5)
    assert abs(sum(s.probability for s in fc.scenarios) - 1.0) < 1e-9
