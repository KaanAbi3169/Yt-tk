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
    high = validate_strategy(df, "voltrend", {"ema": [100]}, pooled_oos_trades=92)
    low = validate_strategy(df, "voltrend", {"ema": [100]}, pooled_oos_trades=5)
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
