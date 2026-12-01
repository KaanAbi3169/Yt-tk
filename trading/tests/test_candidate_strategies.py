"""Candidate strategies: contract + look-ahead safety (fast). Full gate validation runs separately
in ats.research.validate_candidates (minutes on real data), not in the unit suite."""
import numpy as np
import pandas as pd
import pytest

from ats.backtesting.validation import lookahead_check
from ats.research.candidate_strategies import CANDIDATES, GRIDS
from ats.research.validate_candidates import register_candidates


def _ohlc(n=400, seed=1):
    rng = np.random.default_rng(seed)
    close = 100 * np.exp(np.cumsum(rng.normal(0.0003, 0.02, n)))
    idx = pd.date_range("2019-01-01", periods=n, freq="D", tz="UTC")
    high = close * (1 + np.abs(rng.normal(0, 0.01, n)))
    low = close * (1 - np.abs(rng.normal(0, 0.01, n)))
    open_ = close * (1 + rng.normal(0, 0.005, n))
    return pd.DataFrame({"open": open_, "high": high, "low": low, "close": close,
                         "volume": rng.uniform(10, 100, n)}, index=idx)


@pytest.mark.parametrize("name", list(CANDIDATES))
def test_generate_contract(name):
    df = _ohlc()
    out = CANDIDATES[name]().generate(df)
    assert list(out.columns)[:3] == ["entry", "exit", "stop_dist"]
    assert out["entry"].dtype == bool and out["exit"].dtype == bool
    assert out.index.equals(df.index)
    assert (out["stop_dist"].dropna() >= 0).all()


@pytest.mark.parametrize("name", list(CANDIDATES))
def test_no_lookahead(name):
    # the real pipeline's look-ahead probe: re-runs generate() on truncated history at many as-of
    # points and checks the signal at each t is unchanged (i.e. uses only bars <= t)
    assert lookahead_check(_ohlc(n=1500), CANDIDATES[name](), samples=50) == []


def test_registration_is_in_process_and_resolvable():
    from ats.strategies.library import REGISTRY, build
    before = set(REGISTRY)
    names = register_candidates()
    for n in names:
        assert n.startswith("cand_") and n in REGISTRY
        s = build(n, **{k: v[0] for k, v in GRIDS[n].items()})
        assert s.name == n
    # candidates are additive; production strategies remain registered
    assert {"trend_sma", "momentum_roc", "meanrev_rsi"} <= set(REGISTRY)
    assert before <= set(REGISTRY)
