from decimal import Decimal

import pytest

from ats.clients.broker import BrokerError, PaperBroker
from ats.core.types import OrderRequest, OrderStatus as S, Side
from ats.execution.engine import ExecutionEngine, ExecutionError, client_order_id_for
from ats.execution.state_machine import IllegalTransition, transition


def req(cid="c1", sym="SIM_EQ_A", qty="5", px="1000", side=Side.BUY):
    return OrderRequest(cid, sym, side, Decimal(qty), "limit", Decimal(px), None, "d1")


def eng(db, broker, clock, **kw):
    return ExecutionEngine(db, broker, clock, max_per_minute=100, sleep=lambda s: None, **kw)


def test_state_machine_rejects_illegal_transitions():
    assert transition(S.NEW, S.SUBMITTING) == S.SUBMITTING
    with pytest.raises(IllegalTransition):
        transition(S.FILLED, S.NEW)
    with pytest.raises(IllegalTransition):
        transition(S.NEW, S.FILLED)


def test_deterministic_client_order_id():
    assert client_order_id_for("abc") == client_order_id_for("abc")
    assert client_order_id_for("abc") != client_order_id_for("abc", "exit")


def test_fill_and_idempotent_replay(db, broker, clock):
    e = eng(db, broker, clock)
    assert e.submit(req(), broker.get_cash()) == S.FILLED
    assert e.submit(req(), broker.get_cash()) == S.FILLED          # same id -> no second order
    assert len(broker.orders) == 1
    assert e.local_positions() == {"SIM_EQ_A": Decimal(5)}
    assert e.position_mismatches() == {}
    assert e.reserved_cash() == 0


def test_no_concurrent_orders_same_symbol(db, broker, clock, md):
    e = eng(db, broker, clock)
    low = md.quote("SIM_EQ_A", clock.now()).bid * Decimal("0.5")
    assert e.submit(req("a", px=str(low)), broker.get_cash()) == S.ACCEPTED   # resting
    with pytest.raises(ExecutionError):
        e.submit(req("b"), broker.get_cash())


def test_atomic_cash_reservation(db, broker, clock):
    e = eng(db, broker, clock)
    with pytest.raises(ExecutionError):
        e.submit(req(qty="1000", px="1000"), Decimal("10000"))
    assert db.q("SELECT COUNT(*) n FROM orders")[0]["n"] == 0


def test_timeout_after_accept_is_reconciled_not_resent(db, md, clock):
    b = PaperBroker(Decimal("10000"), lambda s: md.quote(s, clock.now()), clock, timeout_prob=1.0)
    e = eng(db, b, clock)
    st = e.submit(req(), b.get_cash())
    assert st == S.FILLED                 # adopted from broker state
    assert len(b.orders) == 1             # never a duplicate order


def test_lost_request_is_resent_with_same_id_then_gives_up(db, md, clock):
    b = PaperBroker(Decimal("10000"), lambda s: md.quote(s, clock.now()), clock, lost_request_prob=1.0)
    e = eng(db, b, clock, max_retries=2)
    st = e.submit(req(), b.get_cash())
    assert st == S.CANCELED and len(b.orders) == 0
    row = db.q("SELECT attempts FROM orders")[0]
    assert row["attempts"] == 3          # bounded: initial + 2 retries
    assert db.q("SELECT kind FROM incidents")[0]["kind"] == "retries_exhausted"


def test_broker_rejection_releases_reservation(db, broker, clock):
    e = eng(db, broker, clock)
    assert e.submit(req(side=Side.SELL), broker.get_cash()) == S.REJECTED   # nothing to sell -> no naked short
    assert e.reserved_cash() == 0


def test_partial_fills_and_crash_recovery(db, md, clock):
    b = PaperBroker(Decimal("10000"), lambda s: md.quote(s, clock.now()), clock, partial_fill_prob=1.0)
    e = eng(db, b, clock)
    assert e.submit(req(qty="8"), b.get_cash()) == S.PARTIALLY_FILLED
    e2 = eng(db, b, clock)               # "restart": fresh engine, same DB
    for _ in range(5):
        e2.reconcile_all()
    assert db.q("SELECT status FROM orders")[0]["status"] == "FILLED"
    assert e2.local_positions()["SIM_EQ_A"] == Decimal(8)


def test_position_mismatch_detected(db, broker, clock):
    e = eng(db, broker, clock)
    e.submit(req(), broker.get_cash())
    broker.positions["SIM_EQ_A"] += 1     # external change / ghost fill
    assert "SIM_EQ_A" in e.position_mismatches()


def test_rate_limit(db, broker, clock):
    e = ExecutionEngine(db, broker, clock, max_per_minute=1, sleep=lambda s: None)
    e.submit(req("x1", sym="SIM_EQ_A", qty="1"), broker.get_cash())
    with pytest.raises(ExecutionError):
        e.submit(req("x2", sym="SIM_EQ_B", qty="1", px="500"), broker.get_cash())


def test_broker_rejects_duplicate_client_order_id(broker):
    broker.submit_order(req())
    with pytest.raises(BrokerError):
        broker.submit_order(req())


def test_paper_partial_fills_work_for_fractional_crypto(db, md, clock):
    """Regression (review 30.11.2026): partial fills required qty > 1 and integer halves."""
    b = PaperBroker(Decimal("10000"), lambda s: md.quote(s, clock.now()), clock, partial_fill_prob=1.0)
    e = ExecutionEngine(db, b, clock, max_per_minute=100, sleep=lambda s: None)
    assert e.submit(req("frac", qty="0.5"), b.get_cash()) == S.PARTIALLY_FILLED
    assert b.orders["frac"].filled_qty == Decimal("0.25")
