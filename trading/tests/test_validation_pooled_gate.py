"""Iteration 3 gate change (owner-approved, branch only).

Pooled mode: oos_trades counts pooled trades when passed; deflated_sharpe uses the
correlation-corrected effective DSR when passed. Defaults must leave behaviour unchanged.
"""
from ats.backtesting.validation import validate_strategy


def test_default_behaviour_unchanged(md):
    rep = validate_strategy(md.bars("SIM_EQ_B", None, 0), "voltrend", {"ema": [100]})
    assert rep.gates["oos_trades"] == (rep.details["oos_metrics"]["trades"] >= 30)
    assert rep.details["deflated_sharpe_prob"] != 0.41  # not overridden


def test_pooled_trade_count_is_used_for_oos_gate(md):
    df = md.bars("SIM_EQ_B", None, 0)
    high = validate_strategy(df, "voltrend", {"ema": [100]}, pooled_oos_trades=92, effective_dsr_prob=0.95)
    low = validate_strategy(df, "voltrend", {"ema": [100]}, pooled_oos_trades=5, effective_dsr_prob=0.95)
    assert high.gates["oos_trades"] is True
    assert low.gates["oos_trades"] is False


def test_effective_dsr_overrides_naive(md):
    rep = validate_strategy(md.bars("SIM_EQ_B", None, 0), "voltrend", {"ema": [100]},
                            pooled_oos_trades=92, effective_dsr_prob=0.41)
    assert rep.details["deflated_sharpe_prob"] == 0.41
    assert rep.gates["deflated_sharpe"] is False
    assert rep.passed is False


def test_pooled_mode_cannot_pass_with_low_effective_dsr(md):
    rep = validate_strategy(md.bars("SIM_EQ_B", None, 0), "voltrend", {"ema": [100]},
                            pooled_oos_trades=10_000, effective_dsr_prob=0.23)
    assert rep.gates["oos_trades"] is True and rep.gates["deflated_sharpe"] is False
    assert rep.passed is False


# ---- review fixes (QA findings on 55c453c) ----
import math

import pytest

from ats.research.pooled_diagnostic import MIN_EFFECTIVE_N, effective_dsr


def _run(md, **kw):
    return validate_strategy(md.bars("SIM_EQ_B", None, 0), "voltrend", {"ema": [100]}, **kw)


def test_mixed_mode_is_refused(md):
    with pytest.raises(ValueError, match="given together"):
        _run(md, pooled_oos_trades=92)
    with pytest.raises(ValueError, match="given together"):
        _run(md, effective_dsr_prob=0.95)


@pytest.mark.parametrize("bad", [float("nan"), float("inf"), -0.1, 1.5])
def test_effective_dsr_must_be_a_probability(md, bad):
    with pytest.raises(ValueError, match="effective_dsr_prob"):
        _run(md, pooled_oos_trades=92, effective_dsr_prob=bad)


@pytest.mark.parametrize("bad", [-1, True, 3.5])
def test_pooled_trade_count_must_be_non_negative_int(md, bad):
    with pytest.raises(ValueError, match="pooled_oos_trades"):
        _run(md, pooled_oos_trades=bad, effective_dsr_prob=0.95)


def test_report_marks_pooled_and_naive_modes(md):
    default = _run(md)
    pooled = _run(md, pooled_oos_trades=92, effective_dsr_prob=0.41)
    assert default.details["pooled_mode"] is False
    assert default.details["dsr_source"] == "naive_per_instrument"
    assert pooled.details["pooled_mode"] is True
    assert pooled.details["dsr_source"] == "pooled_effective"
    assert pooled.details["gate_trades"] == 92
    assert pooled.details["instrument_trades"] == default.details["instrument_trades"]


def test_positive_pooled_gates_pass_when_inputs_are_strong(md):
    rep = _run(md, pooled_oos_trades=92, effective_dsr_prob=0.95)
    assert rep.gates["oos_trades"] is True
    assert rep.gates["deflated_sharpe"] is True


def test_effective_dsr_has_no_clamp_for_small_effective_n():
    # Previously max(30, n_eff) turned n_eff=12 (raw 0.0) into ~0.11. Now it is NaN.
    assert math.isnan(effective_dsr(1.0, 12, 42, 0.0, 3.0, 365))
    assert math.isnan(effective_dsr(1.0, MIN_EFFECTIVE_N - 0.5, 42, 0.0, 3.0, 365))
    v = effective_dsr(1.0, 1256, 42, 0.0, 3.0, 365)
    assert 0.0 <= v <= 1.0 and math.isfinite(v)
