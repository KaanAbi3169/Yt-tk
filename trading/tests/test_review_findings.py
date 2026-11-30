"""Regression tests for the 10 findings of the independent review (30.11.2026)."""
from decimal import Decimal

from conftest import register

from ats.clients.broker import BrokerError, PaperBroker
from ats.core.types import OperatingMode as M, OrderRequest, OrderStatus as S, Side
from ats.execution.engine import ExecutionEngine, ExecutionError


def buy(cid, sym="SIM_EQ_A", qty="5", px="1000", stop=None):
    return OrderRequest(cid, sym, Side.BUY, Decimal(qty), "limit", Decimal(px), Decimal(stop) if stop else None, "d-" + cid)


def hold(system, md, clock, sym="SIM_EQ_A", qty="4", stop_above_price=True):
    """Open a position through the engine and register a stop above the market (so it is breached)."""
    px = md.quote(sym, clock.now()).ask
    system.exe.submit(buy("e1", sym, qty, str(px * 2), stop=str(px * Decimal("1.5"))), system.broker.get_cash())
    system.db.set_state("position_meta", {sym: {"stop": str(px * Decimal("1.5")), "strategy": "trend_sma", "entry_decision": "d-e1"}})


def sells(broker):
    return [o for o in broker.orders.values() if o.side == Side.SELL]


# F1: rate-limited order must not linger as NEW
def test_rate_limited_order_leaves_no_row(db, broker, clock):
    e = ExecutionEngine(db, broker, clock, max_per_minute=0, sleep=lambda s: None)
    try:
        e.submit(buy("r1"), broker.get_cash())
    except ExecutionError:
        pass
    assert db.q("SELECT COUNT(*) n FROM orders")[0]["n"] == 0 and e.reserved_cash() == 0


def test_exits_bypass_entry_rate_limit(system, md, clock):
    hold(system, md, clock)
    system.exe.rl.max = 0
    system.run_cycle()
    assert sells(system.broker)


# F2: resting entry must not block the stop exit
def test_resting_entry_is_cancelled_and_stop_fires(system, md, clock, broker):
    hold(system, md, clock)
    low = md.quote("SIM_EQ_A", clock.now()).bid * Decimal("0.5")
    broker.orders["rest"] = broker.orders["e1"].__class__("rest", "P-x", "SIM_EQ_A", Side.BUY, Decimal(3), Decimal(0), None, S.ACCEPTED)
    broker._limits["rest"] = low
    system.db.x("INSERT INTO orders(client_order_id,symbol,side,qty,limit_price,status,reserved_cash,origin,created_at,updated_at) "
                "VALUES('rest','SIM_EQ_A','BUY','3',?, 'ACCEPTED','100','PAPER',?,?)", (str(low), clock.now().isoformat(), clock.now().isoformat()))
    rep = system.run_cycle()
    assert any(a.startswith("CANCEL entry rest") for a in rep.actions)
    assert sells(broker) and not broker.positions.get("SIM_EQ_A")


# F3: SHADOW mode still protects existing positions
def test_shadow_mode_keeps_stops(system, md, clock, broker):
    hold(system, md, clock)
    system.db.set_state("mode", M.SHADOW_TRADING.value)
    system.run_cycle()
    assert sells(broker)


# F4/F6: orders unknown to the broker are closed, not stuck
def test_orphan_new_or_submitting_orders_are_closed(db, broker, clock):
    e = ExecutionEngine(db, broker, clock, sleep=lambda s: None)
    now = clock.now().isoformat()
    for cid, st in (("o1", "NEW"), ("o2", "SUBMITTING"), ("o3", "UNKNOWN")):
        db.x("INSERT INTO orders(client_order_id,symbol,side,qty,limit_price,status,reserved_cash,origin,created_at,updated_at) "
             "VALUES(?,?,?,?,?,?,?,?,?,?)", (cid, "SIM_EQ_" + cid[-1], "BUY", "1", "10", st, "10", "PAPER", now, now))
    issues = e.reconcile_all()
    assert {r["status"] for r in db.q("SELECT status FROM orders")} == {"CANCELED"}
    assert e.reserved_cash() == 0
    assert len(db.q("SELECT 1 FROM incidents WHERE kind='orphan_order_closed'")) == 3


# F5: illegal broker transition does not crash the cycle
def test_illegal_broker_transition_is_contained(system, md, clock, broker):
    from dataclasses import replace
    low = md.quote("SIM_EQ_A", clock.now()).bid * Decimal("0.5")
    assert system.exe.submit(buy("i1", px=str(low)), broker.get_cash()) == S.ACCEPTED
    broker.orders["i1"] = replace(broker.orders["i1"], status=S.NEW)   # nonsense ACCEPTED -> NEW from "broker"
    rep = system.run_cycle()
    assert system.modes.mode == M.SAFE_MODE
    assert system.db.q("SELECT 1 FROM incidents WHERE kind='illegal_broker_transition'")


# F7: rejected exit is retried with a new id, then escalates
def test_rejected_exit_retried_then_escalates(system, md, clock, broker):
    hold(system, md, clock)
    orig = broker.submit_order
    def reject_sells(req):
        if req.side == Side.SELL:
            raise BrokerError("temporarily rejected")
        return orig(req)
    broker.submit_order = reject_sells
    for _ in range(4):
        system.run_cycle()
    n = system.db.q("SELECT COUNT(*) n FROM orders WHERE side='SELL'")[0]["n"]
    assert n == 3                                            # three distinct attempts, then stop
    assert system.db.q("SELECT 1 FROM incidents WHERE kind='exit_failed'")
    assert system.modes.mode == M.SAFE_MODE


# F8: kill switch re-checked right before each entry order
def test_entry_guard_blocks_after_kill(system, md, clock):
    system.modes.emergency_stop("pressed mid-cycle")
    try:
        system.exe.submit(buy("k1"), system.broker.get_cash())
        assert False, "entry must be refused"
    except ExecutionError as e:
        assert "kill switch" in str(e)


# F9: RUNNING without valid approval is paused every cycle
def test_running_without_approval_pauses(system):
    system.db.set_state("mode", M.RUNNING.value)
    system.run_cycle()
    assert system.modes.mode in (M.PAUSED, M.SAFE_MODE) and not system.modes.can_open_positions()


# F10: pending entries count toward limits; missing stop restored or alerted
def test_pending_entries_count_toward_limits(system, md, clock):
    low = md.quote("SIM_EQ_A", clock.now()).bid * Decimal("0.5")
    system.exe.submit(buy("p1", qty="2", px=str(low)), system.broker.get_cash())
    acct = system.account_state(clock.now())
    assert "SIM_EQ_A" in acct.positions and acct.positions["SIM_EQ_A"]["value"] > 0


def test_missing_stop_is_restored_from_order_record(system, md, clock):
    hold(system, md, clock)
    system.db.set_state("position_meta", {})
    rep = system.run_cycle()
    assert any("stop restored" in i for i in rep.issues) and sells(system.broker)
