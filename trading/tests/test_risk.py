from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

import pytest

from ats.core.money import D, floor_to_lot, money
from ats.core.types import DataOrigin, Instrument, OperatingMode as M, Quote, Side, Signal
from ats.risk_management.capital import risk_capital
from ats.risk_management.engine import AccountState, RiskEngine
from ats.risk_management.kill_switch import ModeError, ModeManager
from ats.risk_management.policy import PolicyError, RiskPolicy, approve_policy, is_policy_approved, load_policy, validate_policy

NOW = datetime(2026, 1, 5, tzinfo=timezone.utc)


def acct(**kw):
    base = dict(equity=D("10000"), cash=D("10000"), reserved_cash=D("0"), peak_equity=D("10000"), pnl_day=D("0"),
                pnl_week=D("0"), pnl_month=D("0"), consecutive_losses=0)
    base.update(kw)
    return AccountState(**base)


def sig(entry="100", stop="95", exp=0.04, sym="SIM_EQ_A", side=Side.BUY, tp=None):
    return Signal(sym, "t", side, 0.8, D(entry), D(stop), D(tp) if tp else None, exp, 0.5, "trend_up", "test", NOW, DataOrigin.SIMULATED)


def quote(bid="99.98", ask="100.02", sym="SIM_EQ_A"):
    return Quote(sym, D(bid), D(ask), NOW, DataOrigin.SIMULATED, "t")


# ---------------------------------------------------------------- money
def test_decimal_from_float_has_no_binary_artefacts():
    assert D(0.1) + D(0.2) == D("0.3")
    assert money("1.005") == D("1.00")  # banker's rounding
    assert floor_to_lot(D("7.9"), D("1")) == D("7")
    with pytest.raises(ValueError):
        D(float("nan"))


# ---------------------------------------------------------------- policy & approval
def test_default_policy_is_proposal_not_approved(policy):
    ok, why = is_policy_approved(policy, key=b"x" * 32, approval_path=Path("/nonexistent"))
    assert not ok and "PROPOSAL" in why


def test_approval_bound_to_exact_policy_bytes(tmp_path, policy):
    ap = tmp_path / "a.json"
    approve_policy(policy, "owner", b"k" * 32, ap)
    assert is_policy_approved(policy, b"k" * 32, ap)[0]
    assert not is_policy_approved(policy, b"wrong-key-wrong-key", ap)[0]
    changed = RiskPolicy(policy.raw, "0" * 64)          # any edit changes the hash
    assert "re-approval" in is_policy_approved(changed, b"k" * 32, ap)[1]


def test_hard_ceilings_and_forbidden_instruments(policy):
    import copy
    raw = copy.deepcopy(policy.raw)
    raw["per_trade"]["max_risk_pct"] = "0.05"
    with pytest.raises(PolicyError):
        validate_policy(RiskPolicy(raw, "x"))
    raw = copy.deepcopy(policy.raw)
    raw["instruments"]["allow_leverage"] = True
    with pytest.raises(PolicyError):
        validate_policy(RiskPolicy(raw, "x"))
    raw = copy.deepcopy(policy.raw)
    raw["instruments"]["allowed_order_types"] = ["limit", "market"]
    with pytest.raises(PolicyError):
        validate_policy(RiskPolicy(raw, "x"))


# ---------------------------------------------------------------- modes / kill switch
def test_system_can_only_move_to_safer_modes(db, tmp_path):
    mm = ModeManager(db, tmp_path)
    db.set_state("mode", "PAPER_TRADING")
    mm.system_transition(M.PAUSED, "t")
    with pytest.raises(ModeError):
        mm.system_transition(M.PAPER_TRADING, "self-resume not allowed")
    mm.emergency_stop("t")
    assert mm.mode == M.EMERGENCY_STOP and not mm.can_open_positions()
    with pytest.raises(ModeError):
        mm.system_transition(M.PAPER_TRADING, "x")


def test_kill_file_works_even_if_db_says_running(db, tmp_path):
    mm = ModeManager(db, tmp_path)
    db.set_state("mode", "PAPER_TRADING")
    (tmp_path / "KILL").write_text("manual")
    assert mm.mode == M.EMERGENCY_STOP


def test_live_requires_owner_and_approved_policy(db, tmp_path):
    mm = ModeManager(db, tmp_path)
    with pytest.raises(ModeError):
        mm.owner_set_mode(M.RUNNING, owner_verified=True, policy_approved=False, reason="x")
    with pytest.raises(ModeError):
        mm.owner_set_mode(M.PAPER_TRADING, owner_verified=False, policy_approved=True, reason="x")
    mm.emergency_stop("x")
    assert mm.owner_set_mode(M.PAPER_TRADING, True, False, "owner clears") == M.PAPER_TRADING
    assert mm.mode == M.PAPER_TRADING


# ---------------------------------------------------------------- sizing & checks
def test_position_size_fixed_fractional(policy):
    re = RiskEngine(policy)
    qty, risk = re.size_position(acct(), D("100"), D("95"), Instrument("SIM_EQ_A"))
    # 0.5% of 10'000 = 50 CHF risk / 5 per unit = 10 units, but 10% cap = 1000/100 = 10 -> 10
    assert qty == D("10") and risk == D("50.00")


def test_fat_finger_cap_limits_order_value(policy):
    re = RiskEngine(policy)
    qty, _ = re.size_position(acct(equity=D("1000000"), cash=D("1000000"), peak_equity=D("1000000")),
                              D("10"), D("9.99"), Instrument("SIM_EQ_A"))
    assert qty * D("10") <= policy.dec("instruments.fat_finger_max_order_value")


def test_sizing_does_not_grow_with_unapproved_equity(policy):
    re = RiskEngine(policy)
    rich = acct(equity=D("20000"), cash=D("20000"), peak_equity=D("20000"), risk_capital=D("10000"))
    q1, _ = re.size_position(rich, D("100"), D("95"), Instrument("SIM_EQ_A"))
    q2, _ = re.size_position(acct(), D("100"), D("95"), Instrument("SIM_EQ_A"))
    assert q1 == q2


def test_risk_vetoes(policy):
    re = RiskEngine(policy)
    ok = re.evaluate(sig(), Instrument("SIM_EQ_A"), quote(), acct(), D("1e8"), D("1e6"), D("18"), D("0"))
    assert ok.approved, [c for c in ok.failed]
    names = lambda v: {c.name for c in v.failed}
    assert "spread" in names(re.evaluate(sig(), Instrument("SIM_EQ_A"), quote("99", "101"), acct(), D("1e8"), D("1e6"), D("18"), D("0")))
    assert "symbol_approved" in names(re.evaluate(sig(sym="XYZ"), Instrument("XYZ"), quote(sym="XYZ"), acct(), D("1e8"), D("1e6"), D("18"), D("0")))
    assert "no_duplicate_order" in names(re.evaluate(sig(), Instrument("SIM_EQ_A"), quote(), acct(open_order_symbols={"SIM_EQ_A"}), D("1e8"), D("1e6"), D("18"), D("0")))
    assert "long_only" in names(re.evaluate(sig(side=Side.SELL), Instrument("SIM_EQ_A"), quote(), acct(), D("1e8"), D("1e6"), D("18"), D("0")))
    assert "net_edge_after_costs" in names(re.evaluate(sig(exp=0.001), Instrument("SIM_EQ_A"), quote(), acct(), D("1e8"), D("1e6"), D("18"), D("0")))
    assert "reward_risk" in names(re.evaluate(sig(tp="104"), Instrument("SIM_EQ_A"), quote(), acct(), D("1e8"), D("1e6"), D("18"), D("0")))
    assert "expectancy_r" in names(re.evaluate(sig(exp=0.005), Instrument("SIM_EQ_A"), quote(), acct(), D("1e8"), D("1e6"), D("18"), D("0")))
    assert "liquidity_adv" in names(re.evaluate(sig(), Instrument("SIM_EQ_A"), quote(), acct(), D("1000"), D("1e6"), D("18"), D("0")))
    full = acct(positions={f"P{i}": {"value": D("100"), "asset_class": "equity_etf"} for i in range(5)})
    assert "max_open_positions" in names(re.evaluate(sig(), Instrument("SIM_EQ_A"), quote(), full, D("1e8"), D("1e6"), D("18"), D("0")))
    crypto = Instrument("SIM_EQ_A", asset_class="crypto")
    assert "asset_class_exposure" in names(re.evaluate(sig(), crypto, quote(), acct(), D("1e8"), D("1e6"), D("18"), D("0")))


def test_circuit_breakers(policy):
    re = RiskEngine(policy)
    assert re.circuit_breakers(acct(pnl_day=D("-200")))[0] == "PAUSED"
    assert re.circuit_breakers(acct(equity=D("8900"), peak_equity=D("10000")))[0] == "EMERGENCY_STOP"
    assert re.circuit_breakers(acct(consecutive_losses=6))[0] == "PAUSED"
    assert re.circuit_breakers(acct())[0] is None


# ---------------------------------------------------------------- capital development
def test_risk_capital_only_reinvests_approved_share_of_realized_net(policy):
    assert risk_capital(policy, D("1000"), D("0"), D("0"), D("0"), D("5000")) == D("10000")  # ceiling + unrealized ignored
    assert risk_capital(policy, D("-500"), D("20"), D("5"), D("0"), D("0")) == D("9475")
    assert risk_capital(policy, D("0"), D("0"), D("0"), D("0"), D("-300")) == D("9700")
