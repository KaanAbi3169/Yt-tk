"""End-to-end tests of the orchestrator, gate and emergency behaviour (paper broker)."""
import json
from decimal import Decimal

from conftest import register

from ats.core.types import OperatingMode as M


def run_days(system, clock, md, n, start=1500):
    idx = md.data["SIM_EQ_A"].index
    reps = []
    for i in range(n):
        clock.ts = idx[start + i].to_pydatetime().replace(hour=16)
        reps.append(system.run_cycle())
    return reps


def test_unvalidated_strategies_never_trade(system, clock, md, broker):
    run_days(system, clock, md, 60)
    assert len(broker.orders) == 0
    decs = system.db.q("SELECT decision, reasons FROM decisions")
    assert decs and all(d["decision"] != "APPROVED" for d in decs)
    assert any("signal_validation" in d["reasons"] for d in decs)


def test_validated_strategies_trade_in_paper_and_respect_limits(system, clock, md, broker, policy):
    for s in ("trend_sma", "momentum_roc", "meanrev_rsi", "breakout_donchian", "voltrend"):
        register(system.db, s)
    reps = run_days(system, clock, md, 160)
    assert len(broker.orders) > 0, "expected paper trades with validated strategies"
    # every order belongs to an APPROVED decision with all 17 steps logged
    for r in system.db.q("SELECT decision_id FROM orders WHERE decision_id IS NOT NULL AND side='BUY'"):
        rec = json.loads(system.db.q("SELECT record FROM decisions WHERE decision_id=?", (r["decision_id"],))[0]["record"])
        assert rec["decision"] == "APPROVED"
        assert {s["n"] for s in rec["steps"]} >= set(range(1, 18)) - {14}
    # hard limits respected
    for o in system.db.q("SELECT qty, limit_price, side FROM orders"):
        if o["side"] == "BUY":
            assert Decimal(o["qty"]) * Decimal(o["limit_price"]) <= policy.dec("instruments.fat_finger_max_order_value") * Decimal("1.0015")
    assert max(len(system.exe.local_positions()), 0) <= int(policy.get("portfolio.max_open_positions"))
    assert system.exe.position_mismatches() == {}
    assert system.db.verify_audit_chain()


def test_shadow_mode_logs_but_never_orders(system, clock, md, broker):
    for s in ("trend_sma", "momentum_roc", "meanrev_rsi", "breakout_donchian", "voltrend"):
        register(system.db, s)
    system.db.set_state("mode", M.SHADOW_TRADING.value)
    run_days(system, clock, md, 120)
    assert len(broker.orders) == 0
    assert system.db.q("SELECT COUNT(*) n FROM decisions")[0]["n"] > 0


def test_emergency_stop_blocks_new_positions(system, clock, md, broker):
    for s in ("trend_sma", "momentum_roc", "meanrev_rsi", "breakout_donchian", "voltrend"):
        register(system.db, s)
    system.modes.emergency_stop("test")
    rep = run_days(system, clock, md, 60)[-1]
    assert len(broker.orders) == 0 and rep.mode == "EMERGENCY_STOP"


def test_broker_outage_enters_safe_mode(system, clock, md, broker):
    broker.healthy = False
    rep = system.run_cycle()
    assert system.modes.mode == M.SAFE_MODE and any("broker" in i for i in rep.issues)
    broker.healthy = True
    system.run_cycle()
    assert system.modes.mode == M.SAFE_MODE        # no self-resume – owner must clear


def test_position_mismatch_enters_safe_mode(system, clock, md, broker):
    broker.positions["SIM_EQ_B"] = Decimal(3)      # unexplained holding at broker
    system.run_cycle()
    assert system.modes.mode == M.SAFE_MODE
    assert system.db.q("SELECT kind FROM incidents")[0]["kind"] == "position_mismatch"


def test_drawdown_triggers_emergency_stop(system, clock, md, broker):
    system.db.set_state("peak_equity", "20000")    # equity 10'000 -> 50% drawdown
    rep = system.run_cycle()
    assert system.modes.mode == M.EMERGENCY_STOP and (system.data_dir / "KILL").exists()


def test_llm_required_but_unavailable_means_wait(system, clock, md, broker):
    from ats.agents.analysts import DevilsAdvocate
    from ats.model_router.router import ModelRouter
    for s in ("trend_sma", "momentum_roc", "meanrev_rsi", "breakout_donchian", "voltrend"):
        register(system.db, s)
    system.advocate = DevilsAdvocate(ModelRouter(system.db, Decimal("3"), Decimal("50"), client=None), use_llm=True)
    run_days(system, clock, md, 100)
    assert len(broker.orders) == 0
    assert system.db.q("SELECT COUNT(*) n FROM decisions WHERE decision='APPROVED'")[0]["n"] == 0
    assert system.db.q("SELECT COUNT(*) n FROM decisions WHERE reasons LIKE '%LLM review required%'")[0]["n"] > 0


def test_restart_does_not_duplicate_orders(system, clock, md, broker, policy, tmp_path):
    from ats.orchestrator.system import TradingSystem
    for s in ("trend_sma", "momentum_roc", "meanrev_rsi", "breakout_donchian", "voltrend"):
        register(system.db, s)
    run_days(system, clock, md, 120)
    n_orders = len(broker.orders)
    restarted = TradingSystem(system.db, md, broker, clock, policy, app_cfg=system.cfg, data_dir=tmp_path)
    restarted.run_cycle()                           # same bar again after "crash"
    assert len(broker.orders) <= n_orders + 1       # at most a legitimate exit, never a duplicate entry
    cids = [r["client_order_id"] for r in system.db.q("SELECT client_order_id FROM orders")]
    assert len(cids) == len(set(cids))
