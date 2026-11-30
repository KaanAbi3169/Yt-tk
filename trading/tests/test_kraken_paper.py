"""Paper-trading pipeline on REAL historical Kraken candles (cached official archive).
Category: SIMULATED execution on real market data – not a broker integration test.
Skipped when the cache is missing (run `python -m ats.cli data download`)."""
import json
import tomllib
from datetime import timedelta
from decimal import Decimal
from pathlib import Path

import pytest

from ats.clients.broker import PaperBroker
from ats.core.clock import FixedClock
from ats.database.db import Database
from ats.market_data.kraken_history import CACHE
from ats.market_data.kraken_provider import KrakenProvider
from ats.orchestrator.system import TradingSystem
from ats.risk_management.policy import load_policy

ROOT = Path(__file__).resolve().parents[1]
UNIVERSE = ["XBTUSD", "ETHUSD", "SOLUSD", "XRPUSD"]
needs_cache = pytest.mark.skipif(not all((CACHE / f"{a}_1440.csv").exists() for a in UNIVERSE + ["USDCHF"]),
                                 reason="Kraken archive cache missing – NOT TESTED")


def build(db, tmp_path, start_idx=-200):
    md = KrakenProvider(UNIVERSE, md=None, rest_top_up=False)
    idx = md.data["XBTUSD"].index
    clock = FixedClock(idx[start_idx].to_pydatetime() + timedelta(minutes=1))
    cfg = tomllib.loads((ROOT / "configs" / "app.toml").read_text())
    f = cfg["fees"]
    broker = PaperBroker(Decimal("1000"), lambda s: md.quote(s, clock.now()), clock, fee_bps=Decimal(f["taker_bps"]),
                         min_fee=Decimal(0), slippage_bps=Decimal(f["slippage_bps"]), maker_fee_bps=Decimal(f["maker_bps"]),
                         fx_fn=lambda s: md.fx_to_chf(s, clock.now()), currency_fn=md.quote_currency)
    pol = load_policy()
    system = TradingSystem(db, md, broker, clock, pol, app_cfg=cfg, data_dir=tmp_path)
    for s in cfg["strategies"]["enabled"]:   # TEST-ONLY override: pretend strategies are validated
        db.x("INSERT OR REPLACE INTO strategy_registry(name,version,status,variants_tested,metrics,updated_at) VALUES(?,?,?,?,?,?)",
             (s, "1.0", "PAPER_EXPERIMENT", 1, json.dumps({"expectancy_ret": 0.08, "trades": 200, "win_rate": 0.45}), "2026"))
    return system, md, clock, broker, idx


@needs_cache
def test_owner_policy_values_are_applied():
    p = load_policy()
    assert p.dec("capital.start_capital") == Decimal("1000.00") and p.dec("capital.live_capital") == 0
    assert p.dec("per_trade.max_risk_pct") == Decimal("0.005") and p.dec("loss_limits.max_drawdown_pct") == Decimal("0.08")
    assert int(p.get("portfolio.max_open_positions")) == 3 and p.dec("capital.cash_reserve_pct") == Decimal("0.20")
    assert p.get("instruments.allow_leverage") is False and p.get("instruments.allow_margin") is False


@needs_cache
def test_paper_pipeline_on_real_kraken_history(tmp_path):
    db = Database(":memory:")
    system, md, clock, broker, idx = build(db, tmp_path)
    for i in range(len(idx) - 200, len(idx)):
        clock.ts = idx[i].to_pydatetime() + timedelta(minutes=1)
        system.run_cycle()
    fills = db.q("SELECT * FROM fills")
    assert fills, "expected paper fills with the test override"
    assert {f["currency"] for f in fills} == {"USD"}
    assert all(Decimal("0.7") < Decimal(f["fx_to_chf"]) < Decimal("1.1") for f in fills)   # real USDCHF
    # every BUY respects the owner's limits in CHF (100 CHF fat-finger cap)
    for o in db.q("SELECT * FROM orders WHERE side='BUY' AND CAST(filled_qty AS REAL) > 0"):
        f = db.q("SELECT price, fx_to_chf FROM fills WHERE client_order_id=?", (o["client_order_id"],))[0]
        assert Decimal(o["filled_qty"]) * Decimal(f["price"]) * Decimal(f["fx_to_chf"]) <= Decimal("100.5")
    assert system.exe.position_mismatches() == {}
    assert len(system.exe.local_positions()) <= 3
    assert db.verify_audit_chain()


@needs_cache
def test_restart_restores_paper_state_without_mismatch(tmp_path):
    from ats.cli import restore_paper_broker
    db = Database(tmp_path / "p.sqlite")
    system, md, clock, broker, idx = build(db, tmp_path)
    for i in range(len(idx) - 200, len(idx) - 100):
        clock.ts = idx[i].to_pydatetime() + timedelta(minutes=1)
        system.run_cycle()
    cash, pos = broker.get_cash(), broker.get_positions()
    fresh = PaperBroker(Decimal("1000"), broker.quote_fn, clock)
    restore_paper_broker(fresh, db, Decimal("1000"))
    assert fresh.get_positions() == pos and abs(fresh.get_cash() - cash) <= Decimal("0.05")


@needs_cache
def test_bars_never_include_unfinished_candle():
    md = KrakenProvider(["XBTUSD"], md=None, rest_top_up=False)
    last_close_time = md.data["XBTUSD"].index[-1]
    assert md.bars("XBTUSD", last_close_time - timedelta(seconds=1), 0).index[-1] < last_close_time
