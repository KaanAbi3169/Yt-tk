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
    """App config. ATS_STATE_DIR (cloud/iPhone operation) relocates DB, state and reports to a
    separate directory (the `trading-state` branch checkout)."""
    cfg = tomllib.loads((ROOT / "configs" / "app.toml").read_text())
    state = os.environ.get("ATS_STATE_DIR")
    if state:
        cfg["runtime"]["data_dir"] = state
        cfg["runtime"]["db_file"] = str(Path(state) / "ats.sqlite")
    return cfg


def _reports_dir() -> Path:
    state = os.environ.get("ATS_STATE_DIR")
    return Path(state) / "reports" if state else ROOT / "reports"


def _db():
    from ats.database.db import Database
    cfg = _cfg()
    db = Database(ROOT / cfg["runtime"]["db_file"])
    if db.get_state("mode") is None:          # fresh DB: configured start mode, never RUNNING
        mode = cfg["runtime"].get("initial_mode", "PAPER_TRADING")
        db.set_state("mode", "PAPER_TRADING" if mode == "RUNNING" else mode)
    return db


def _policy():
    from ats.risk_management.policy import load_policy
    return load_policy()


def _provider(live: bool | None = None):
    """synthetic | csv | kraken (official archive + REST top-up; live quotes for `run`)."""
    from ats.market_data.providers import CsvProvider, SyntheticProvider
    c = _cfg()["data"]
    if c["provider"] == "synthetic":
        return SyntheticProvider()
    if c["provider"] == "csv":
        return CsvProvider(ROOT / c["csv_dir"])
    from ats.clients.kraken import KrakenMarketData
    from ats.market_data.kraken_provider import KrakenProvider
    md = None
    try:
        md = KrakenMarketData()
        md.system_status()
    except Exception as e:  # offline -> archive only (clearly logged)
        print(f"WARNING: Kraken REST unreachable ({type(e).__name__}) – using cached archive only", file=sys.stderr)
        md = None
    return KrakenProvider(_policy().approved_symbols, md=md, interval=int(c.get("interval", 1440)),
                          live=bool(c.get("live_quotes")) if live is None else live, rest_top_up=md is not None,
                          log=lambda m: print(m, file=sys.stderr))


def _bt_config():
    """Backtest costs that mirror the live/paper execution model."""
    from ats.backtesting.engine import BTConfig, Costs
    cfg, pol = _cfg(), _policy()
    if cfg["data"]["provider"] != "kraken":
        return BTConfig()
    f = cfg["fees"]
    maker = cfg.get("execution", {}).get("entry_style") == "maker"
    return BTConfig(initial_capital=float(pol.dec("capital.start_capital")), risk_pct=float(pol.dec("per_trade.max_risk_pct")),
                    max_position_pct=float(pol.dec("per_trade.max_position_pct")),
                    costs=Costs(spread_bps=float(f["spread_bps"]), slippage_bps=float(f["slippage_bps"]), fee_bps=float(f["taker_bps"]),
                                min_fee=0.0, fx_bps=float(f.get("fx_bps", 0)), participation=float(pol.dec("per_trade.max_participation_pct")),
                                entry_fee_bps=float(f["maker_bps"] if maker else f["taker_bps"]), exit_fee_bps=float(f["taker_bps"])),
                    periods_per_year=365, lot_size=1e-8)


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
    md, db = _provider(live=False), _db()
    cfgd = _cfg()["data"]
    btc = _bt_config()
    crypto = cfgd["provider"] == "kraken"
    syms = a.symbols.split(",") if a.symbols else md.symbols()
    names = [a.strategy] if a.strategy else list(REGISTRY)
    total_variants = sum(len(list(__import__("itertools").product(*g.values()))) for g in grids.values())
    out, lines = {}, [f"# Strategie-Validierung {datetime.now(timezone.utc):%Y-%m-%d %H:%M} UTC", "",
                      f"Datenquelle: **{md.origin.value}** ({md.name})" + (" – ECHTE Kraken-Kursdaten (offizielles Archiv + REST), Zeitraum ab "
                      + cfgd.get('validation_start', '') + "; Kosten: Maker-Einstieg " + str(btc.costs.entry_fee_bps) + " bp, Taker-Ausstieg "
                      + str(btc.costs.exit_fee_bps) + " bp, Slippage, Spread, FX" if crypto else ". Ergebnisse auf synthetischen Daten sagen NICHTS über reale Märkte aus."), "",
                      f"Getestete Varianten gesamt (Selektions-Bias-Korrektur): {total_variants} Parameter-Kombinationen × {len(syms)} Symbole", ""]
    for name in names:
        reps = []
        for s in syms:
            df = md.bars(s, None, 0)
            if crypto:
                df = df[df.index >= cfgd.get("validation_start", "2018-01-01")]
            r = validate_strategy(df, name, grids[name], btc, total_variants_tested=total_variants * len(syms),
                                  train_bars=730 if crypto else 756, test_bars=365 if crypto else 252)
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
    _reports_dir().mkdir(parents=True, exist_ok=True)
    rp = _reports_dir() / f"validation_{datetime.now(timezone.utc):%Y%m%d}.md"
    rp.write_text("\n".join(lines))
    (_reports_dir() / "validation_latest.json").write_text(json.dumps(out, indent=1, default=str))
    print(f"report: {rp}")


# ---------------------------------------------------------------- simulate / run
def _paper_system(clock, live: bool | None = None):
    from ats.clients.broker import PaperBroker
    from ats.orchestrator.system import TradingSystem
    md, db, policy, cfg = _provider(live=live), _db(), _policy(), _cfg()
    cash = db.get_state("paper_cash")
    start = Decimal(cash) if cash else policy.dec("capital.start_capital")
    if cfg["data"]["provider"] == "kraken":
        f = cfg["fees"]
        norm = None
        if md.md is not None:
            norm = lambda sym, side, q, p: md.md.pair(sym).normalize(side, q, p)   # Kraken precision + minimums
        quote = (lambda s: md.quote(s)) if md.live else (lambda s: md.quote(s, clock.now()))
        fx = (lambda s: md.fx_to_chf(s)) if md.live else (lambda s: md.fx_to_chf(s, clock.now()))
        broker = PaperBroker(start, quote, clock, fee_bps=Decimal(f["taker_bps"]), min_fee=Decimal(0),
                             slippage_bps=Decimal(f["slippage_bps"]), maker_fee_bps=Decimal(f["maker_bps"]),
                             fx_fn=fx, currency_fn=md.quote_currency, normalize_fn=norm)
    else:
        broker = PaperBroker(start, lambda s: md.quote(s, clock.now()), clock,
                             Decimal(cfg["paper_broker"]["fee_bps"]), Decimal(cfg["paper_broker"]["min_fee"]),
                             Decimal(cfg["paper_broker"]["slippage_bps"]))
    restore_paper_broker(broker, db, policy.dec("capital.start_capital"))
    from ats.model_router.router import build_router
    router = build_router(db, cfg, policy)
    return TradingSystem(db, md, broker, clock, policy, cfg, ROOT / cfg["runtime"]["data_dir"], router=router), md, db, broker


def restore_paper_broker(broker, db, start_capital: Decimal) -> None:
    """Paper broker state is DERIVED from the persisted fills journal (single source of truth),
    so a restart never produces a phantom position mismatch."""
    from ats.core.money import D, money
    cash, pos = Decimal(start_capital), {}
    for f in db.q("SELECT side, symbol, qty, price, fee, fx_to_chf FROM fills ORDER BY ts, id"):
        q, px, fee, fx = D(f["qty"]), D(f["price"]), D(f["fee"]), D(f["fx_to_chf"])
        if f["side"] == "BUY":
            cash -= money((q * px + fee) * fx)
            pos[f["symbol"]] = pos.get(f["symbol"], Decimal(0)) + q
        else:
            cash += money((q * px - fee) * fx)
            pos[f["symbol"]] = pos.get(f["symbol"], Decimal(0)) - q
    broker.cash = money(cash)
    broker.positions = {s: q for s, q in pos.items() if q != 0}


def _reset_paper(db, system):
    for t in ("orders", "fills", "decisions", "equity_snapshots"):
        db.x(f"DELETE FROM {t}")
    db.set_state("position_meta", {})
    db.set_state("peak_equity", str(system.policy.dec("capital.start_capital")))
    db.set_state("paper_cash", str(system.policy.dec("capital.start_capital")))
    db.audit("owner:cli", "paper_reset", {})


def cmd_simulate(a):
    """Historical replay through the full production pipeline (paper broker, no live prices).
    Kraken provider: REAL historical candles; synthetic provider: generated data (labelled)."""
    from ats.core.clock import FixedClock
    from ats.reporting.reports import write_daily_report
    md = _provider(live=False)
    idx = md.data[md.symbols()[0]].index
    start = a.start if a.start >= 0 else len(idx) + a.start
    start = max(start, 260)
    clock = FixedClock(idx[start].to_pydatetime())
    system, md, db, broker = _paper_system(clock, live=False)
    if a.fresh:
        _reset_paper(db, system)
    for i in range(min(a.days, len(idx) - start)):
        clock.ts = idx[start + i].to_pydatetime() + __import__("datetime").timedelta(minutes=1)
        rep = system.run_cycle()
        for act in rep.actions:
            if act.startswith(("ENTRY", "EXIT", "mode", "EMERGENCY", "CANCEL")):
                print(clock.ts.date(), act)
        for iss in rep.issues:
            print(clock.ts.date(), "ISSUE", iss)
    p = write_daily_report(db, clock.now(), ROOT / "reports", lambda s: md.quote(s, clock.now()))
    print("mode:", system.modes.mode.value, "| cash CHF:", broker.get_cash(), "| report:", p)


def cmd_run(a):
    """Long-running service: scheduler loop, heartbeat, PID file, graceful shutdown, crash containment.
    provider=kraken  -> PAPER trading on LIVE Kraken prices (real clock, new candles fetched each cycle)
    provider=synthetic -> accelerated replay of generated data (1 simulated day per cycle)"""
    from ats.core.clock import Clock, FixedClock
    from ats.monitoring.health import Supervisor
    from ats.reporting.reports import write_daily_report
    cfg = _cfg()
    log = _logger("engine", a.log_file)
    pid = ROOT / cfg["runtime"]["data_dir"] / "ats.pid"
    pid.parent.mkdir(parents=True, exist_ok=True)
    pid.write_text(str(os.getpid()))
    synthetic = cfg["data"]["provider"] == "synthetic"
    if synthetic:
        md0 = _provider()
        clock = FixedClock(md0.data[md0.symbols()[0]].index[1500].to_pydatetime().replace(hour=16))
    else:
        clock = Clock()
    system, md, db, broker = _paper_system(clock)
    sup = Supervisor(db, system.modes)
    stop = {"flag": False}
    signal.signal(signal.SIGTERM, lambda *_: stop.update(flag=True))
    signal.signal(signal.SIGINT, lambda *_: stop.update(flag=True))
    i = int(db.get_state("sim_day_index", 1500)) if synthetic else 0
    last_report = None
    db.audit("system", "service_start", {"provider": cfg["data"]["provider"], "mode": system.modes.mode.value})
    if not synthetic and db.get_state("service_started_at") is None:
        db.set_state("service_started_at", datetime.now(timezone.utc).isoformat())
    cycles = 0
    while not stop["flag"]:
        try:
            if synthetic:
                clock.ts = md.data[md.symbols()[0]].index[i].to_pydatetime().replace(hour=16)
            elif hasattr(md, "refresh"):
                md.refresh(clock.now())
            rep = system.run_cycle()
            db.set_state("paper_cash", str(broker.get_cash()))
            log.info(json.dumps({"ts": rep.ts, "mode": rep.mode, "actions": rep.actions, "issues": rep.issues}))
            if last_report != clock.now().date():
                write_daily_report(db, clock.now(), ROOT / "reports",
                                   (lambda s: md.quote(s)) if getattr(md, "live", False) else (lambda s: md.quote(s, clock.now())))
                last_report = clock.now().date()
            if synthetic:
                i += 1
                db.set_state("sim_day_index", i)
        except Exception as e:  # crash containment – never silently continue trading
            status = sup.handle("orchestrator", type(e).__name__, str(e)[:500], fix=None, severity="HIGH")
            log.error(f"cycle error -> {status}: {e}")
        cycles += 1
        if a.max_cycles and cycles >= a.max_cycles:
            break
        for _ in range(int(a.interval or cfg["runtime"]["cycle_seconds"])):
            if stop["flag"]:
                break
            time.sleep(1)
    db.heartbeat("orchestrator", "STOPPED", "graceful shutdown")
    db.audit("system", "service_stop", {"cycles": cycles})
    pid.unlink(missing_ok=True)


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


def cmd_data(a):
    """data download | universe | quality – real Kraken data, cached locally."""
    from ats.clients.kraken import KrakenMarketData
    from ats.market_data.kraken_history import CACHE, download_pairs, load_csv
    import pandas as pd
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d")
    if a.action == "download":
        pairs = a.pairs.split(",") if a.pairs else _policy().approved_symbols + ["USDCHF"]
        download_pairs(pairs, [int(x) for x in a.intervals.split(",")])
    elif a.action == "universe":
        from ats.market_data.universe import as_table, score_pairs
        f = _cfg()["fees"]
        sc = score_pairs(KrakenMarketData(), taker_fee=float(f["taker_bps"]) / 1e4, maker_fee=float(f["maker_bps"]) / 1e4)
        out = ROOT / "reports" / f"universe_{stamp}.md"
        out.write_text(f"# Kraken-Universum {stamp} (Live-Daten api.kraken.com)\n\n" + as_table(sc) +
                       "\n\nAuswahl für Paper Trading: siehe configs/risk_policy.toml `approved_symbols` (Eigentümerentscheid).\n")
        print(as_table(sc)); print("report:", out)
    elif a.action == "quality":
        rows = ["| Datei | von | bis | Kerzen | fehlend | Duplikate | max. |Log-Rendite| |", "|---|---|---|---|---|---|---|"]
        for f in sorted(CACHE.glob("*.csv")):
            df = load_csv(f)
            iv = int(f.stem.rsplit("_", 1)[1])
            full = pd.date_range(df.index[0], df.index[-1], freq=pd.Timedelta(minutes=iv))
            r = __import__("numpy").log(df["close"]).diff().abs().max()
            rows.append(f"| {f.name} | {df.index[0].date()} | {df.index[-1].date()} | {len(df)} | {len(full) - len(df)} "
                        f"({(len(full) - len(df)) / len(full):.1%}) | {int(df.index.duplicated().sum())} | {r:.2f} |")
        out = ROOT / "reports" / f"data_quality_{stamp}.md"
        out.write_text("# Datenqualität Kraken OHLCVT\n\nQuelle: offizielles Kraken-Archiv (support.kraken.com/articles/360047124832). "
                       "Fehlende Kerzen = Intervalle ohne Trades (laut Kraken nicht aufgefüllt).\n\n" + "\n".join(rows) + "\n")
        print("\n".join(rows)); print("report:", out)


def cmd_ai(a):
    """AI settings. Mode/profile changes are reversible; budget approval is an OWNER action."""
    from ats.model_router.router import AI_MODES, PROFILES, build_router
    db, cfg = _db(), _cfg()
    if a.action == "mode":
        if a.value not in AI_MODES:
            sys.exit(f"choose one of {AI_MODES}")
        db.set_state("ai_mode", a.value); db.audit("owner:cli", "ai_mode", {"mode": a.value})
    elif a.action == "profile":
        if a.value not in PROFILES:
            sys.exit(f"choose one of {list(PROFILES)}")
        db.set_state("router_profile", a.value); db.audit("owner:cli", "router_profile", {"profile": a.value})
    elif a.action == "approve-budget":
        if input(f"Kostenpflichtige KI-Aufrufe bis {a.daily} CHF/Tag und {a.monthly} CHF/Monat freigeben? Tippe FREIGABE: ").strip() != "FREIGABE":
            sys.exit("abgebrochen")
        db.set_state("ai_budget_approval", {"daily_chf": str(a.daily), "monthly_chf": str(a.monthly), "by": "owner:cli",
                                             "at": datetime.now(timezone.utc).isoformat()})
        db.audit("owner:cli", "ai_budget_approved", {"daily": str(a.daily), "monthly": str(a.monthly)})
    elif a.action == "revoke-budget":
        db.set_state("ai_budget_approval", None); db.audit("owner:cli", "ai_budget_revoked", {})
    elif a.action == "self-evaluate":
        print(json.dumps(build_router(db, cfg, _policy()).self_evaluate(), indent=1, default=str)); return
    r = build_router(db, cfg, _policy())
    print(json.dumps({**r.budget_status(), "api_key_present": bool(os.environ.get("ANTHROPIC_API_KEY")),
                      "client_created": r.client is not None, "overrides": db.get_state("router_overrides", {})},
                     indent=1, default=str))


def cmd_tax(a):
    """Tax documentation export (CHF) – no tax assessment."""
    from ats.reporting.tax import export_year
    db = _db()
    price_fn = None
    try:
        md = _provider(live=False)
        if hasattr(md, "fx_to_chf") and hasattr(md, "data"):
            price_fn = lambda s, t: Decimal(str(md.bars(s, t, 1)["close"].iloc[-1])) * md.fx_to_chf(s, t)
    except Exception as e:
        print(f"WARNING: no price source for year-end values ({e})", file=sys.stderr)
    start = Decimal(a.start_portfolio) if a.start_portfolio else None
    for p in export_year(db, a.year, ROOT / "reports" / "tax" / str(a.year), price_fn, start):
        print(p)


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
    from ats.model_router.router import build_router
    db, md, cfg = _db(), _provider(), _cfg()
    pol = load_policy()
    if getattr(md, "live", False):
        qf, fxf = (lambda s: md.quote(s)), (lambda s: md.fx_to_chf(s))
    else:
        last = db.q("SELECT ts FROM equity_snapshots ORDER BY ts DESC LIMIT 1")
        at = datetime.fromisoformat(last[0]["ts"]) if last else None
        qf, fxf = (lambda s: md.quote(s, at)), (lambda s: md.fx_to_chf(s, at))
    app = create_app(db, pol, ROOT / cfg["runtime"]["data_dir"], qf, router=build_router(db, cfg, pol), fx_fn=fxf)
    uvicorn.run(app, host=a.host, port=a.port, log_level="warning")


def _logger(name: str, log_file: str | None):
    """stdout + optional rotating file (5 x 5 MB); secrets are redacted before writing."""
    import logging
    from logging.handlers import RotatingFileHandler
    from ats.security.sanitize import redact

    class Redact(logging.Filter):
        def filter(self, record):
            record.msg = redact(str(record.msg))
            return True

    lg = logging.getLogger(f"ats.{name}")
    if lg.handlers:
        return lg
    lg.setLevel(logging.INFO)
    fmt = logging.Formatter("%(asctime)s %(levelname)s %(message)s")
    h = logging.StreamHandler(sys.stdout); h.setFormatter(fmt); lg.addHandler(h)
    if log_file:
        path = Path(log_file) if Path(log_file).is_absolute() else ROOT / log_file
        path.parent.mkdir(parents=True, exist_ok=True)
        fh = RotatingFileHandler(path, maxBytes=5_000_000, backupCount=5, encoding="utf-8")
        fh.setFormatter(fmt); lg.addHandler(fh)
    lg.addFilter(Redact())
    return lg


def cmd_cycle(a):
    """ONE complete cycle for cloud/iPhone operation (GitHub Actions, hourly). No PC needed.
    1. owner action from the iPhone (workflow input)   2. PAUSE / STOP control files
    3. paper trading cycle on LIVE Kraken prices       4. STATUS.md + equity.svg + daily report
    5. alerts.json for push notifications (GitHub issue / Telegram)"""
    from ats.core.clock import Clock
    from ats.core.types import OperatingMode as M
    from ats.reporting.reports import write_daily_report
    from ats.reporting.status_page import write_status
    from ats.risk_management.policy import approve_policy, is_policy_approved
    cfg = _cfg()
    state = Path(cfg["runtime"]["data_dir"])
    state.mkdir(parents=True, exist_ok=True)
    log = _logger("cycle", None)
    clock = Clock()
    system, md, db, broker = _paper_system(clock, live=True)
    modes = system.modes
    mode_before = modes.mode.value
    alerts = []
    act = (a.action or "cycle").strip().lower()
    owner = os.environ.get("ATS_ACTOR", "owner")
    # ---- 1. owner actions (only repository owners/collaborators can start a workflow run)
    if act == "pause":
        modes.owner_set_mode(M.PAUSED, owner_verified=True, policy_approved=False, reason=f"iPhone: pause by {owner}")
    elif act == "resume":
        modes.owner_set_mode(M.PAPER_TRADING, owner_verified=True, policy_approved=False, reason=f"iPhone: resume by {owner}")
        db.set_state("stop_by_file", False); db.set_state("pause_by_file", False)
    elif act == "emergency-stop":
        modes.emergency_stop(f"iPhone: emergency stop by {owner}", actor=f"owner:{owner}")
    elif act.startswith("profile-"):
        prof = act.split("-", 1)[1].upper()
        if prof in ("ECO", "BALANCED", "PERFORMANCE"):
            db.set_state("router_profile", prof); db.audit(f"owner:{owner}", "router_profile", {"profile": prof})
    elif act == "approve-risk":
        key = os.environ.get("OWNER_APPROVAL_KEY", "")
        if os.environ.get("ATS_CONFIRM", "") != "GENEHMIGT":
            alerts.append("approve-risk abgelehnt: Bestätigung 'GENEHMIGT' fehlt")
        elif len(key) < 16:
            alerts.append("approve-risk abgelehnt: Secret OWNER_APPROVAL_KEY fehlt oder zu kurz")
        else:
            rec = approve_policy(system.policy, owner, key.encode())
            db.audit(f"owner:{owner}", "risk_policy_approved", {"sha256": rec["policy_sha256"]})
            alerts.append(f"Risikokonfiguration signiert ({rec['policy_sha256'][:12]}…) – Live bleibt gesperrt, solange live_capital = 0")
    # ---- 2. control files (GitHub app: create / delete a file in the state branch)
    stop_f, pause_f = state / "STOP", state / "PAUSE"
    if stop_f.exists() and modes.mode != M.EMERGENCY_STOP:
        modes.emergency_stop("STOP-Datei (iPhone)", actor="owner:file"); db.set_state("stop_by_file", True)
    elif not stop_f.exists() and db.get_state("stop_by_file") and modes.mode == M.EMERGENCY_STOP:
        modes.owner_set_mode(M.PAPER_TRADING, True, False, "STOP-Datei gelöscht (iPhone)"); db.set_state("stop_by_file", False)
    if pause_f.exists() and modes.mode in (M.PAPER_TRADING, M.SHADOW_TRADING, M.RUNNING):
        modes.owner_set_mode(M.PAUSED, True, False, "PAUSE-Datei (iPhone)"); db.set_state("pause_by_file", True)
    elif not pause_f.exists() and db.get_state("pause_by_file") and modes.mode == M.PAUSED:
        modes.owner_set_mode(M.PAPER_TRADING, True, False, "PAUSE-Datei gelöscht (iPhone)"); db.set_state("pause_by_file", False)
    # ---- 3. trading cycle
    crit_before = db.q("SELECT COUNT(*) n FROM incidents WHERE severity='CRITICAL'")[0]["n"]
    extra = {}
    try:
        n_new = md.refresh(clock.now()) if hasattr(md, "refresh") else 0
        rep = system.run_cycle()
        db.set_state("paper_cash", str(broker.get_cash()))
        extra = {"Zeit (UTC)": rep.ts[:19], "Aktionen": "; ".join(rep.actions) or "–", "Hinweise": "; ".join(rep.issues) or "–",
                 "neue Tageskerzen": n_new}
        log.info(json.dumps({"mode": rep.mode, "actions": rep.actions, "issues": rep.issues}))
    except Exception as e:
        from ats.monitoring.health import Supervisor
        Supervisor(db, modes).handle("orchestrator", type(e).__name__, str(e)[:500], fix=None, severity="HIGH")
        alerts.append(f"Zyklusfehler: {type(e).__name__}: {str(e)[:200]}")
        extra = {"Fehler": f"{type(e).__name__}: {str(e)[:200]}"}
    # ---- 4. reports
    from ats.core.clock import to_zurich
    today = to_zurich(clock.now()).date().isoformat()
    quote = lambda s: md.quote(s)
    fx = lambda s: md.fx_to_chf(s)
    if db.get_state("last_daily_report") != today or act == "report":
        try:
            write_daily_report(db, clock.now(), _reports_dir(), quote)
            db.set_state("last_daily_report", today)
        except Exception as e:
            alerts.append(f"Tagesbericht fehlgeschlagen: {e}")
    ok, _ = is_policy_approved(system.policy)
    repo = os.environ.get("GITHUB_SERVER_URL", "") and f"{os.environ['GITHUB_SERVER_URL']}/{os.environ.get('GITHUB_REPOSITORY', '')}"
    write_status(db, state, clock.now(), quote_fn=quote, fx_fn=fx, policy_ok=ok, repo_url=repo or "",
                 state_branch=os.environ.get("ATS_STATE_BRANCH", "trading-state"), extra=extra)
    # ---- 5. alerts
    mode_after = modes.mode.value
    if mode_after != mode_before and mode_after in ("EMERGENCY_STOP", "SAFE_MODE", "PAUSED"):
        why = db.q("SELECT payload FROM audit_log WHERE event IN ('mode_change','EMERGENCY_STOP') ORDER BY id DESC LIMIT 1")
        alerts.append(f"Modus {mode_before} → {mode_after}" + (f": {why[0]['payload'][:200]}" if why else ""))
    crit_after = db.q("SELECT COUNT(*) n FROM incidents WHERE severity='CRITICAL'")[0]["n"]
    if crit_after > crit_before:
        alerts.append(f"{crit_after - crit_before} neue kritische Störung(en) – siehe STATUS.md")
    (state / "alerts.json").write_text(json.dumps(alerts, ensure_ascii=False))
    if alerts and os.environ.get("TELEGRAM_BOT_TOKEN") and os.environ.get("TELEGRAM_CHAT_ID"):
        from ats.clients.notify import TelegramNotifier
        TelegramNotifier().send("ATS Trading", "\n".join(alerts))
    print(json.dumps({"mode": mode_after, "alerts": alerts}, ensure_ascii=False))


def cmd_doctor(a):
    """Automatic dependency & environment check. Exit code 1 if a REQUIRED item fails."""
    import importlib.metadata as md_
    import platform
    import shutil
    res = []

    def add(name, ok, detail, required=True):
        res.append((name, ok, detail, required))

    add("Python >= 3.12", sys.version_info >= (3, 12), platform.python_version())
    for line in (ROOT / "requirements.txt").read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        name, _, want = line.partition("==")
        try:
            have = md_.version(name)
            add(f"Paket {name}", True, have + ("" if have == want else f" (getestet mit {want})"))
        except md_.PackageNotFoundError:
            add(f"Paket {name}", False, "fehlt – pip install -r requirements.txt")
    data = ROOT / _cfg()["runtime"]["data_dir"]
    try:
        data.mkdir(parents=True, exist_ok=True); (data / ".w").write_text("x"); (data / ".w").unlink()
        add("Schreibrechte data/", True, str(data))
    except OSError as e:
        add("Schreibrechte data/", False, str(e))
    free = shutil.disk_usage(ROOT).free / 1e9
    add("Freier Speicher >= 1 GB", free >= 1, f"{free:.1f} GB")
    try:
        _policy(); add("Risikokonfiguration gültig", True, "configs/risk_policy.toml")
    except Exception as e:
        add("Risikokonfiguration gültig", False, str(e))
    try:
        db = _db(); add("Datenbank", db.q("PRAGMA integrity_check")[0][0] == "ok", f"Schema v{db.q('PRAGMA user_version')[0][0]}")
    except Exception as e:
        add("Datenbank", False, str(e))
    try:
        from ats.clients.kraken import KrakenMarketData
        add("Kraken öffentliche API", True, KrakenMarketData().system_status(), required=False)
    except Exception as e:
        add("Kraken öffentliche API", False, f"nicht erreichbar ({type(e).__name__})", required=False)
    from ats.market_data.kraken_history import CACHE
    missing = [s for s in _policy().approved_symbols + ["USDCHF"] if not (CACHE / f"{s}_1440.csv").exists()]
    add("Historische Kraken-Daten", not missing, "vollständig" if not missing else f"fehlen: {missing} – python -m ats.cli data download",
        required=_cfg()["data"]["provider"] == "kraken")
    env = ROOT / ".env"
    if env.exists():
        mode = oct(env.stat().st_mode)[-3:]
        add(".env Rechte 600", mode == "600" or os.name == "nt", mode, required=False)
    from ats.dashboard.settings import secret_status
    sec = secret_status()
    add("Dashboard-Zugang konfiguriert", sec["DASHBOARD_PASSWORD"]["set"] and sec["DASHBOARD_USER"]["set"],
        "python -m ats.cli setup", required=False)
    width = max(len(r[0]) for r in res)
    for n, ok, d, req in res:
        print(f"{'OK  ' if ok else ('FEHLT' if req else 'WARN')} {n.ljust(width)}  {d}")
    if any(not ok and req for _, ok, _, req in res):
        sys.exit(1)


def cmd_setup(a):
    """Interactive configuration wizard (terminal). Secrets are entered hidden and never printed."""
    import secrets as _secrets
    from ats.dashboard.settings import SettingsError, secret_status, set_env
    print("ATS-Einrichtung – leere Eingabe = unverändert/überspringen. Werte werden nur in .env gespeichert.\n")
    sec = secret_status()
    vals = {}
    user = input(f"Dashboard-Benutzer [{sec['DASHBOARD_USER'].get('value') or 'owner'}]: ").strip() or sec["DASHBOARD_USER"].get("value") or "owner"
    vals["DASHBOARD_USER"] = user
    if not sec["DASHBOARD_PASSWORD"]["set"] or input("Dashboard-Passwort ändern? [j/N]: ").lower().startswith("j"):
        pw = getpass.getpass("Dashboard-Passwort (mind. 12 Zeichen, leer = zufällig erzeugen): ")
        if not pw:
            pw = _secrets.token_urlsafe(18); print(f"Erzeugtes Passwort (jetzt notieren, wird nicht wieder angezeigt): {pw}")
        vals["DASHBOARD_PASSWORD"] = pw
    if not sec["OWNER_APPROVAL_KEY"]["set"] and input("Eigentümer-Signaturschlüssel erzeugen? [J/n]: ").lower() != "n":
        k = _secrets.token_urlsafe(32)
        print(f"OWNER_APPROVAL_KEY (sicher aufbewahren, z. B. Passwortmanager): {k}")
        if input("Auch in .env speichern? (bequemer, aber weniger sicher) [j/N]: ").lower().startswith("j"):
            vals["OWNER_APPROVAL_KEY"] = k
    for key, prompt in (("KRAKEN_API_KEY", "Kraken API Key (nur für Live, ohne Auszahlungsrecht; leer = später)"),
                        ("KRAKEN_API_SECRET", "Kraken API Secret"), ("ANTHROPIC_API_KEY", "Anthropic API Key (optional)")):
        v = getpass.getpass(f"{prompt}: ")
        if v:
            vals[key] = v
    vals.setdefault("KRAKEN_PRIVATE_ENABLED", "false")
    try:
        changed = set_env(vals, allow_cli_only=True)
    except SettingsError as e:
        sys.exit(f"Fehler: {e}")
    print("Gespeichert:", ", ".join(changed))
    _db().audit("owner:cli", "setup_wizard", {"keys": changed})
    print("\nNächste Schritte: python -m ats.cli doctor · python -m ats.cli data download · scripts/start")


def cmd_init_db(a):
    db = _db()
    print("Datenbank:", db.path, "Schema v", db.migrate(), "Integrität:", db.q("PRAGMA integrity_check")[0][0])


def cmd_health(a):
    """Health check for scripts/Docker. Exit 0 = healthy, 1 = unhealthy."""
    from ats.monitoring.health import stale_heartbeats, system_check
    from ats.risk_management.kill_switch import ModeManager
    cfg, db = _cfg(), _db()
    chk = system_check(db)
    mode = ModeManager(db, ROOT / cfg["runtime"]["data_dir"]).mode.value
    stale = stale_heartbeats(db, int(cfg["runtime"]["cycle_seconds"]) * 3)
    healthy = chk["integrity"] == "ok" and chk["audit_chain_ok"] and (not a.require_engine or not stale)
    print(json.dumps({"healthy": healthy, "mode": mode, "stale_components": stale, **chk}))
    sys.exit(0 if healthy else 1)


def cmd_restore(a):
    """Restore a backup. Refuses while the engine runs; keeps a safety copy of the current DB."""
    from ats.database.db import Database
    cfg = _cfg()
    if (ROOT / cfg["runtime"]["data_dir"] / "ats.pid").exists() and not a.force:
        sys.exit("Dienst läuft (data/ats.pid) – zuerst scripts/stop ausführen.")
    import shutil, sqlite3, tempfile
    src = Path(a.file)
    if not src.is_file() or src.stat().st_size == 0:
        sys.exit(f"Backup-Datei nicht gefunden oder leer: {src}")
    try:                                    # validate READ-ONLY – the backup file is never modified
        ro = sqlite3.connect(f"file:{src}?mode=ro", uri=True)
        tables = {r[0] for r in ro.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        n_audit = ro.execute("SELECT COUNT(*) FROM audit_log").fetchone()[0] if "audit_log" in tables else 0
        ok_int = ro.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
        ro.close()
    except sqlite3.DatabaseError as e:
        sys.exit(f"keine gültige ATS-Datenbank: {e}")
    if not ok_int or "orders" not in tables or n_audit == 0:
        sys.exit("Backup ist leer, beschädigt oder keine ATS-Datenbank – Wiederherstellung abgebrochen.")
    tmp = Path(tempfile.mkdtemp()) / "check.sqlite"
    shutil.copy(src, tmp)
    cand = Database(tmp)
    if not cand.verify_audit_chain():
        sys.exit("Audit-Kette im Backup verletzt – Wiederherstellung abgebrochen.")
    src = tmp
    dbfile = ROOT / cfg["runtime"]["db_file"]
    if dbfile.exists():
        safety = dbfile.with_name(f"pre_restore_{datetime.now(timezone.utc):%Y%m%d_%H%M%S}.sqlite")
        _db().backup(safety); print("Sicherheitskopie:", safety)
        for ext in ("", "-wal", "-shm"):
            Path(str(dbfile) + ext).unlink(missing_ok=True)
    restored = Database(src); restored.backup(dbfile)
    check = Database(dbfile)
    ok = check.q("PRAGMA integrity_check")[0][0] == "ok" and check.verify_audit_chain()
    check.audit("owner:cli", "restore", {"from": src.name})
    print("Wiederhergestellt:", dbfile, "OK" if ok else "FEHLER")
    sys.exit(0 if ok else 1)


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


def _load_env(path: Path = ROOT / ".env") -> None:
    """Minimal .env loader (KEY=VALUE). Existing environment variables win."""
    if not path.exists():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            if v and k.strip() not in os.environ:
                os.environ[k.strip()] = v.strip()


def main(argv=None):
    _load_env()
    ap = argparse.ArgumentParser(prog="ats")
    sp = ap.add_subparsers(dest="cmd", required=True)
    v = sp.add_parser("validate"); v.add_argument("--strategy"); v.add_argument("--symbols"); v.set_defaults(f=cmd_validate)
    s = sp.add_parser("simulate"); s.add_argument("--days", type=int, default=365)
    s.add_argument("--start", type=int, default=-365, help="bar index; negative = from the end")
    s.add_argument("--fresh", action="store_true"); s.set_defaults(f=cmd_simulate)
    r = sp.add_parser("run"); r.add_argument("--interval", type=int); r.add_argument("--max-cycles", type=int, default=0)
    r.add_argument("--log-file", default=None)
    r.set_defaults(f=cmd_run)
    ar = sp.add_parser("approve-risk"); ar.add_argument("--owner", required=True); ar.set_defaults(f=cmd_approve_risk)
    k = sp.add_parser("kill"); k.add_argument("--reason", default="manual"); k.set_defaults(f=cmd_kill)
    m = sp.add_parser("set-mode"); m.add_argument("mode"); m.add_argument("--reason", default="owner cli"); m.set_defaults(f=cmd_set_mode)
    ai = sp.add_parser("ai"); ai.add_argument("action", choices=["status", "mode", "profile", "approve-budget", "revoke-budget", "self-evaluate"])
    ai.add_argument("value", nargs="?"); ai.add_argument("--daily", type=Decimal, default=Decimal("0")); ai.add_argument("--monthly", type=Decimal, default=Decimal("0"))
    ai.set_defaults(f=cmd_ai)
    tx = sp.add_parser("tax"); tx.add_argument("action", choices=["export"]); tx.add_argument("--year", type=int, required=True)
    tx.add_argument("--start-portfolio", help="CHF value of crypto holdings on 1 Jan (for the KS-36 volume indicator)")
    tx.set_defaults(f=cmd_tax)
    dt = sp.add_parser("data"); dt.add_argument("action", choices=["download", "universe", "quality"])
    dt.add_argument("--pairs"); dt.add_argument("--intervals", default="1440,240,60"); dt.set_defaults(f=cmd_data)
    ss = sp.add_parser("set-strategy-status"); ss.add_argument("name"); ss.add_argument("status")
    ss.add_argument("--reason", required=True); ss.set_defaults(f=cmd_set_strategy_status)
    sp.add_parser("status").set_defaults(f=cmd_status)
    d = sp.add_parser("dashboard"); d.add_argument("--host", default="127.0.0.1"); d.add_argument("--port", type=int, default=8080); d.set_defaults(f=cmd_dashboard)
    sp.add_parser("backup").set_defaults(f=cmd_backup)
    cy = sp.add_parser("cycle"); cy.add_argument("--action", default=os.environ.get("ATS_ACTION", "cycle"))
    cy.set_defaults(f=cmd_cycle)
    sp.add_parser("doctor").set_defaults(f=cmd_doctor)
    sp.add_parser("setup").set_defaults(f=cmd_setup)
    sp.add_parser("init-db").set_defaults(f=cmd_init_db)
    hc = sp.add_parser("health"); hc.add_argument("--require-engine", action="store_true"); hc.set_defaults(f=cmd_health)
    rs = sp.add_parser("restore"); rs.add_argument("file"); rs.add_argument("--force", action="store_true"); rs.set_defaults(f=cmd_restore)
    a = ap.parse_args(argv)
    a.f(a)


if __name__ == "__main__":
    main()
