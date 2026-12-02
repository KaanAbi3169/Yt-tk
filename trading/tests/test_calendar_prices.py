"""Tests for the dashboard calendar (daily invested/profit/loss) and the price-history curve."""
from datetime import datetime, timezone

from ats.database.db import Database
from ats.reporting.status_page import calendar_month, price_history


def _fill(db, cid, side, qty, price, ts, fx="1"):
    db.x("INSERT INTO fills(client_order_id,symbol,side,qty,price,fee,ts,origin,exec_id,currency,fx_to_chf)"
         " VALUES(?,?,?,?,?,?,?,?,?,?,?)",
         (cid, "XBTUSD", side, qty, price, "0.5", ts, "PAPER", cid + "x", "USD", fx))


def test_calendar_empty_without_trades_is_honest():
    db = Database(":memory:")
    cal = calendar_month(db, datetime(2026, 12, 2, tzinfo=timezone.utc))
    assert cal["month"] == "2026-12" and cal["days"] == {}


def test_calendar_invested_profit_loss():
    db = Database(":memory:")
    # a BUY (invest) then a SELL above cost (profit), same instrument, in December 2026
    _fill(db, "o1", "BUY", "0.001", "50000", "2026-12-05T10:00:00+00:00")   # invested 50 CHF
    _fill(db, "o2", "SELL", "0.001", "52000", "2026-12-06T10:00:00+00:00")  # realised +~2 gross
    cal = calendar_month(db, datetime(2026, 12, 10, tzinfo=timezone.utc))
    d5, d6 = cal["days"]["2026-12-05"], cal["days"]["2026-12-06"]
    assert d5["invested"] == 50.0 and d5["profit"] == 0.0 and d5["loss"] == 0.0
    assert d6["profit"] > 0 and d6["loss"] == 0.0


def test_calendar_loss_is_red_bucket():
    db = Database(":memory:")
    _fill(db, "o1", "BUY", "0.001", "50000", "2026-12-05T10:00:00+00:00")
    _fill(db, "o2", "SELL", "0.001", "48000", "2026-12-07T10:00:00+00:00")  # realised loss
    cal = calendar_month(db, datetime(2026, 12, 10, tzinfo=timezone.utc))
    assert cal["days"]["2026-12-07"]["loss"] > 0 and cal["days"]["2026-12-07"]["profit"] == 0.0


def test_price_history_from_cached_archive():
    ph = price_history(("XBTUSD",), n=30)
    assert "XBTUSD" in ph and len(ph["XBTUSD"]) > 0
    row = ph["XBTUSD"][-1]
    assert set(row) == {"d", "c"} and row["c"] > 0 and row["d"].count("-") == 2
