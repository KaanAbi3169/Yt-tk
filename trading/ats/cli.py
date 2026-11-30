"""Command line entry point: python -m ats.cli <command>"""
from __future__ import annotations

import argparse
import getpass
import json
import os
import signal
import sys
import time
import tomllib
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def _cfg() -> dict:
    return tomllib.loads((ROOT / "configs" / "app.toml").read_text())


def _db():
    from ats.database.db import Database
    return Database(ROOT / _cfg()["runtime"]["db_file"])


def _provider():
    from ats.market_data.providers import CsvProvider, SyntheticProvider
    c = _cfg()["data"]
    return SyntheticProvider() if c["provider"] == "synthetic" else CsvProvider(ROOT / c["csv_dir"])


# ---------------------------------------------------------------- validate
def cmd_validate(a):
    import numpy as np
    from ats.backtesting.engine import BTConfig
    from ats.backtesting.validation import validate_strategy
    from ats.strategies.library import REGISTRY
    grids = {
        "trend_sma": {"fast": [20, 50], "slow": [150, 200]},
        "momentum_roc": {"lookback": [63, 126], "threshold": [0.05, 0.10]},
        "meanrev_rsi": {"rsi_n": [2, 3], "entry": [10, 15]},
        "breakout_donchian": {"entry_n": [40, 55], "exit_n": [20]},
        "voltrend": {"ema": [100, 150]},
    }
    md, db = _provider(), _db()
    syms = a.symbols.split(",") if a.symbols else md.symbols()
    names = [a.strategy] if a.strategy else list(REGISTRY)
    total_variants = sum(len(list(__import__("itertools").product(*g.values()))) for g in grids.values())
    out, lines = {}, [f"# Strategie-Validierung {datetime.now(timezone.utc):%Y-%m-%d %H:%M} UTC", "",
                      f"Datenquelle: **{md.origin.value}** ({md.name}). Ergebnisse auf synthetischen Daten sagen NICHTS über reale Märkte aus.", "",
                      f"Getestete Varianten gesamt (Selektions-Bias-Korrektur): {total_variants} Parameter-Kombinationen × {len(syms)} Symbole", ""]
    for name in names:
        reps = []
        for s in syms:
            df = md.bars(s, None, 0)
            r = validate_strategy(df, name, grids[name], BTConfig(), total_variants_tested=total_variants * len(syms))
            reps.append(r)
            print(f"{name:18s} {s:11s} passed={r.passed} " + " ".join(f"{k}={'✓' if v else '✗'}" for k, v in r.gates.items()))
        pass_rate = sum(r.passed for r in reps) / len(reps)
        oos = [r.details["oos_metrics"] for r in reps]
        agg = {"trades": int(sum(m["trades"] for m in oos)), "expectancy_ret": float(np.mean([m["expectancy_ret"] for m in oos])),
               "win_rate": float(np.mean([m["win_rate"] for m in oos])), "sharpe_mean": float(np.mean([m["sharpe"] for m in oos])),
               "pass_rate": pass_rate, "data_origin": md.origin.value}
        status = "PAPER" if pass_rate >= 0.6 else "REJECTED"
        db.x("INSERT OR REPLACE INTO strategy_registry(name,version,status,variants_tested,metrics,updated_at) VALUES(?,?,?,?,?,?)",
             (name, "1.0", status, total_variants * len(syms), json.dumps(agg), datetime.now(timezone.utc).isoformat()))
        db.audit("validation", "strategy_status", {"name": name, "status": status, "agg": agg})
        out[name] = {"status": status, "agg": agg, "per_symbol": {s: {"passed": r.passed, "gates": r.gates,
                     "oos": r.details["oos_metrics"], "benchmark_sharpe": r.details["benchmark"]["sharpe"],
                     "dsr": r.details["deflated_sharpe_prob"]} for s, r in zip(syms, reps)}}
        lines += [f"## {name} → **{status}** (bestanden auf {pass_rate:.0%} der Symbole)", "",
                  "| Symbol | OOS-Trades | Sharpe | PF | MaxDD | DSR | Benchmark-Sharpe | Gates nicht bestanden |", "|---|---|---|---|---|---|---|---|"]
        for s, r in zip(syms, reps):
            m = r.details["oos_metrics"]
            failed = ", ".join(k for k, v in r.gates.items() if not v) or "–"
            lines.append(f"| {s} | {m['trades']} | {m['sharpe']:.2f} | {m['profit_factor']:.2f} | {m['max_drawdown']:.1%} | "
                         f"{r.details['deflated_sharpe_prob']:.2f} | {r.details['benchmark']['sharpe']:.2f} | {failed} |")
        lines.append("")
    rp = ROOT / "reports" / f"validation_{datetime.now(timezone.utc):%Y%m%d}.md"
    rp.write_text("\n".join(lines))
    (ROOT / "reports" / "validation_latest.json").write_text(json.dumps(out, indent=1, default=str))
    print(f"report: {rp}")


# ---------------------------------------------------------------- simulate / run
def _paper_system(clock):
    from ats.clients.broker import PaperBroker
    from ats.orchestrator.system import TradingSystem
    from ats.risk_management.policy import load_policy
    md, db, policy, cfg = _provider(), _db(), load_policy(), _cfg()
    cash = db.get_state("paper_cash")
    broker = PaperBroker(Decimal(cash) if cash else policy.dec("capital.start_capital"),
                         lambda s: md.quote(s, clock.now()), clock,
                         Decimal(cfg["paper_broker"]["fee_bps"]), Decimal(cfg["paper_broker"]["min_fee"]),
                         Decimal(cfg["paper_broker"]["slippage_bps"]))
    return TradingSystem(db, md, broker, clock, policy, cfg, ROOT / cfg["runtime"]["data_dir"]), md, db, broker


def cmd_simulate(a):
    """Replay N simulated trading days through the full production pipeline (paper broker)."""
    from ats.core.clock import FixedClock
    from ats.reporting.reports import write_daily_report
    md = _provider()
    idx = md.data[md.symbols()[0]].index if hasattr(md, "data") else None
    if idx is None:
        sys.exit("simulate requires the synthetic provider")
    clock = FixedClock(idx[a.start].to_pydatetime().replace(hour=16))
    system, md, db, broker = _paper_system(clock)
    if a.fresh:
        for t in ("orders", "fills", "decisions", "equity_snapshots"):
            db.x(f"DELETE FROM {t}")
        db.set_state("position_meta", {}); db.set_state("peak_equity", str(system.policy.dec("capital.start_capital")))
    for i in range(a.days):
        clock.ts = idx[a.start + i].to_pydatetime().replace(hour=16)
        rep = system.run_cycle()
        for act in rep.actions:
            if act.startswith(("ENTRY", "EXIT", "mode", "EMERGENCY")):
                print(clock.ts.date(), act)
        for iss in rep.issues:
            print(clock.ts.date(), "ISSUE", iss)
    p = write_daily_report(db, clock.now(), ROOT / "reports", lambda s: md.quote(s, clock.now()))
    print("mode:", system.modes.mode.value, "| cash:", broker.get_cash(), "| report:", p)


def cmd_run(a):
    """Long-running service loop (scheduler, heartbeat, graceful shutdown, crash-safe)."""
    from ats.core.clock import Clock, FixedClock
    from ats.monitoring.health import Supervisor
    from ats.reporting.reports import write_daily_report
    cfg = _cfg()
    md = _provider()
    synthetic = hasattr(md, "data")
    clock = FixedClock(md.data[md.symbols()[0]].index[1500].to_pydatetime().replace(hour=16)) if synthetic else Clock()
    system, md, db, broker = _paper_system(clock)
    sup = Supervisor(db, system.modes)
    stop = {"flag": False}
    signal.signal(signal.SIGTERM, lambda *_: stop.update(flag=True))
    signal.signal(signal.SIGINT, lambda *_: stop.update(flag=True))
    i = int(db.get_state("sim_day_index", 1500)) if synthetic else 0
    last_report = None
    while not stop["flag"]:
        try:
            if synthetic:
                clock.ts = md.data[md.symbols()[0]].index[i].to_pydatetime().replace(hour=16)
            rep = system.run_cycle()
            db.set_state("paper_cash", str(broker.get_cash()))
            print(json.dumps({"ts": rep.ts, "mode": rep.mode, "actions": rep.actions, "issues": rep.issues}), flush=True)
            if last_report != clock.now().date():
                write_daily_report(db, clock.now(), ROOT / "reports", lambda s: md.quote(s, clock.now()))
                last_report = clock.now().date()
            if synthetic:
                i += 1
                db.set_state("sim_day_index", i)
        except Exception as e:  # crash containment – never silently continue trading
            status = sup.handle("orchestrator", type(e).__name__, str(e)[:500], fix=None, severity="HIGH")
            print(f"cycle error -> {status}: {e}", file=sys.stderr, flush=True)
        for _ in range(int(a.interval or cfg["runtime"]["cycle_seconds"])):
            if stop["flag"]:
                break
            time.sleep(1)
    db.heartbeat("orchestrator", "STOPPED", "graceful shutdown")


# ---------------------------------------------------------------- owner actions
def cmd_approve_risk(a):
    from ats.risk_management.policy import approve_policy, load_policy
    key = os.environ.get("OWNER_APPROVAL_KEY") or getpass.getpass("OWNER_APPROVAL_KEY: ")
    p = load_policy()
    print("Policy SHA-256:", p.sha256)
    print(open(ROOT / "configs" / "risk_policy.toml").read())
    if input("Diese Risikoparameter verbindlich genehmigen? Tippe GENEHMIGT: ").strip() != "GENEHMIGT":
        sys.exit("abgebrochen")
    approve_policy(p, a.owner, key.encode())
    _db().audit(f"owner:{a.owner}", "risk_policy_approved", {"sha256": p.sha256})
    print("genehmigt. Live-Trading bleibt trotzdem aus, bis ein Live-Broker-Adapter freigegeben ist.")


def cmd_kill(a):
    from ats.risk_management.kill_switch import ModeManager
    ModeManager(_db(), ROOT / _cfg()["runtime"]["data_dir"]).emergency_stop(a.reason, actor="owner:cli")
    print("EMERGENCY_STOP gesetzt (Datei data/KILL + DB).")


def cmd_set_mode(a):
    from ats.core.types import OperatingMode as M
    from ats.risk_management.kill_switch import ModeManager
    from ats.risk_management.policy import is_policy_approved, load_policy
    if M(a.mode) == M.RUNNING:
        sys.exit("RUNNING ist in diesem Build gesperrt (kein freigegebener Live-Broker-Adapter).")
    ok, _ = is_policy_approved(load_policy())
    mm = ModeManager(_db(), ROOT / _cfg()["runtime"]["data_dir"])
    print(mm.owner_set_mode(M(a.mode), owner_verified=True, policy_approved=ok, reason=a.reason).value)


def cmd_set_strategy_status(a):
    """Owner action. PAPER_EXPERIMENT lets a rejected strategy trade SIMULATED money only, to
    exercise the pipeline; it is labeled everywhere. LIVE requires a passed validation."""
    db = _db()
    if a.status == "LIVE":
        row = db.q("SELECT status FROM strategy_registry WHERE name=?", (a.name,))
        if not row or row[0]["status"] != "PAPER":
            sys.exit("LIVE nur für Strategien, die alle Validierungs-Gates bestanden haben (Status PAPER) – plus Paper/Shadow-Phase.")
    if a.status not in ("PAPER_EXPERIMENT", "REJECTED", "LIVE", "SHADOW"):
        sys.exit("erlaubt: PAPER_EXPERIMENT, SHADOW, REJECTED, LIVE")
    old = db.q("SELECT metrics FROM strategy_registry WHERE name=?", (a.name,))
    db.x("INSERT OR REPLACE INTO strategy_registry(name,version,status,variants_tested,metrics,updated_at) VALUES(?,?,?,?,?,?)",
         (a.name, "1.0", a.status, 0, old[0]["metrics"] if old else "{}", datetime.now(timezone.utc).isoformat()))
    db.audit("owner:cli", "strategy_status_override", {"name": a.name, "status": a.status, "reason": a.reason})
    print(a.name, "->", a.status)


def cmd_status(a):
    from ats.monitoring.health import system_check
    from ats.risk_management.kill_switch import ModeManager
    from ats.risk_management.policy import is_policy_approved, load_policy
    db = _db()
    print(json.dumps({"mode": ModeManager(db, ROOT / _cfg()["runtime"]["data_dir"]).mode.value,
                      "policy": is_policy_approved(load_policy())[1], **system_check(db)}, indent=1))


def cmd_dashboard(a):
    import uvicorn
    from ats.dashboard.app import create_app
    from ats.risk_management.policy import load_policy
    db, md = _db(), _provider()
    last = db.q("SELECT ts FROM equity_snapshots ORDER BY ts DESC LIMIT 1")
    at = datetime.fromisoformat(last[0]["ts"]) if last else None
    app = create_app(db, load_policy(), ROOT / _cfg()["runtime"]["data_dir"], lambda s: md.quote(s, at))
    uvicorn.run(app, host=a.host, port=a.port, log_level="warning")


def cmd_backup(a):
    dest = ROOT / "data" / "backups" / f"ats_{datetime.now(timezone.utc):%Y%m%d_%H%M%S}.sqlite"
    dest.parent.mkdir(parents=True, exist_ok=True)
    db = _db()
    db.backup(dest)
    from ats.database.db import Database
    restored = Database(dest)          # restore test: open + integrity check
    ok = restored.q("PRAGMA integrity_check")[0][0] == "ok" and restored.verify_audit_chain()
    print(dest, "restore-test:", "OK" if ok else "FAILED")
    if not ok:
        sys.exit(1)


def main(argv=None):
    ap = argparse.ArgumentParser(prog="ats")
    sp = ap.add_subparsers(dest="cmd", required=True)
    v = sp.add_parser("validate"); v.add_argument("--strategy"); v.add_argument("--symbols"); v.set_defaults(f=cmd_validate)
    s = sp.add_parser("simulate"); s.add_argument("--days", type=int, default=250); s.add_argument("--start", type=int, default=1500)
    s.add_argument("--fresh", action="store_true"); s.set_defaults(f=cmd_simulate)
    r = sp.add_parser("run"); r.add_argument("--interval", type=int); r.set_defaults(f=cmd_run)
    ar = sp.add_parser("approve-risk"); ar.add_argument("--owner", required=True); ar.set_defaults(f=cmd_approve_risk)
    k = sp.add_parser("kill"); k.add_argument("--reason", default="manual"); k.set_defaults(f=cmd_kill)
    m = sp.add_parser("set-mode"); m.add_argument("mode"); m.add_argument("--reason", default="owner cli"); m.set_defaults(f=cmd_set_mode)
    ss = sp.add_parser("set-strategy-status"); ss.add_argument("name"); ss.add_argument("status")
    ss.add_argument("--reason", required=True); ss.set_defaults(f=cmd_set_strategy_status)
    sp.add_parser("status").set_defaults(f=cmd_status)
    d = sp.add_parser("dashboard"); d.add_argument("--host", default="127.0.0.1"); d.add_argument("--port", type=int, default=8080); d.set_defaults(f=cmd_dashboard)
    sp.add_parser("backup").set_defaults(f=cmd_backup)
    a = ap.parse_args(argv)
    a.f(a)


if __name__ == "__main__":
    main()
