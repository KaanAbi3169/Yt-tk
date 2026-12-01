"""Tax export: CHF conversion, average-cost P/L incl. fees, FIFO holding period, year filter."""
import csv
from datetime import datetime, timezone
from decimal import Decimal

from ats.reporting.tax import build_transactions, export_year, holdings_at, ks36_indicators


def fill(db, cid, side, qty, px, fee, ts, fx="0.9", ccy="USD", ex=None):
    db.x("INSERT INTO fills(client_order_id,symbol,side,qty,price,fee,ts,origin,exec_id,currency,fx_to_chf) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
         (cid, "XBTUSD", side, qty, px, fee, ts, "PAPER", ex or cid, ccy, fx))


def test_realised_pl_in_chf_with_fees_and_holding_period(db, tmp_path):
    fill(db, "b1", "BUY", "0.002", "50000", "0.4", "2026-01-10T10:00:00+00:00")             # cost (100+0.4)*0.9 = 90.36
    fill(db, "s1", "SELL", "0.002", "60000", "0.96", "2026-09-10T10:00:00+00:00", fx="0.8")  # proceeds 120*0.8 = 96
    tx = build_transactions(db, 2026)
    sell = tx[1]
    assert Decimal(sell["anschaffungswert_chf"]) == Decimal("90.36")
    assert Decimal(sell["realisiert_chf"]) == Decimal("5.64")                     # 96 - 90.36
    assert Decimal(sell["realisiert_nach_gebuehr_chf"]) == Decimal("4.87")        # - 0.96*0.8 (0.768 -> 0.77)
    assert float(sell["haltedauer_tage"]) == 243.0
    k = ks36_indicators(db, 2026, Decimal("1000"))["indikatoren"]
    assert k["haltedauer_mind_6_monate"]["indikator_privat"] is True
    assert k["kapitalgewinne_unter_50pct_einkommen"]["indikator_privat"] is None   # never guessed
    paths = export_year(db, 2026, tmp_path, price_fn=lambda s, t: Decimal("50000"), start_portfolio_chf=Decimal("1000"))
    rows = list(csv.DictReader(open(paths[0]), delimiter=";"))
    assert len(rows) == 2 and rows[0]["waehrung"] == "USD"
    assert holdings_at(db, datetime(2026, 12, 31, tzinfo=timezone.utc)) == {}


def test_year_filter_and_year_end_holdings(db):
    fill(db, "b1", "BUY", "0.001", "50000", "0.2", "2025-12-31T22:00:00+00:00")   # 23:00 Zurich -> 2025
    fill(db, "b2", "BUY", "0.001", "50000", "0.2", "2025-12-31T23:30:00+00:00")   # 00:30 Zurich -> 2026
    assert len(build_transactions(db, 2025)) == 1 and len(build_transactions(db, 2026)) == 1
    assert holdings_at(db, datetime(2025, 12, 31, 22, 59, 59, tzinfo=timezone.utc)) == {"XBTUSD": Decimal("0.001")}


def test_tax_guard_blocks_new_entries_only_when_enabled(system, clock, broker):
    system.db.x("INSERT INTO fills(client_order_id,symbol,side,qty,price,fee,ts,origin,exec_id,currency,fx_to_chf) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
                ("b1", "SIM_EQ_A", "BUY", "600", "100", "0", clock.now().isoformat(), "PAPER", "x1", "CHF", "1"))
    broker.positions["SIM_EQ_A"] = Decimal("600")   # keep broker and journal consistent
    system.db.set_state("position_meta", {"SIM_EQ_A": {"stop": "1", "strategy": "trend_sma", "entry_decision": "x"}})
    system.cfg["tax_guard"] = {"enabled": True, "max_turnover_multiple": 0.01}   # base = first snapshot of the year
    rep = system.run_cycle()
    assert any("tax guard" in a for a in rep.actions), (rep.mode, rep.actions, rep.issues)
    system.cfg["tax_guard"]["enabled"] = False
    rep2 = system.run_cycle()
    assert not any("tax guard" in a for a in rep2.actions)
