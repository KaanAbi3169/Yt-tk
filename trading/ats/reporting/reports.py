"""Metrics for dashboard and daily report. Calculations are plain code; an LLM may only
write the prose summary (Haiku) – numbers always come from here."""
from __future__ import annotations

import csv
import io
import json
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

import numpy as np
import pandas as pd

from ats.core.clock import to_zurich
from ats.core.money import D
from ats.database.db import Database
from ats.portfolio.accounting import build_book, period_starts, pnl_since


def equity_series(db: Database) -> pd.Series:
    rows = db.q("SELECT ts, equity FROM equity_snapshots ORDER BY ts")
    if not rows:
        return pd.Series(dtype=float)
    return pd.Series([float(r["equity"]) for r in rows], index=pd.to_datetime([r["ts"] for r in rows], format="ISO8601", utc=True))


def performance(db: Database) -> dict:
    eq = equity_series(db)
    book = build_book(db)
    trades = [float(t["pnl_gross"] - t["fee"]) for t in book.closed_trades]
    wins, losses = [t for t in trades if t > 0], [t for t in trades if t <= 0]
    daily = eq.resample("1D").last().dropna().pct_change().dropna() if len(eq) > 2 else pd.Series(dtype=float)
    sd, dsd = daily.std(), daily[daily < 0].std()
    dd = float((eq / eq.cummax() - 1).min()) if len(eq) else 0.0
    return {
        "trades": len(trades), "win_rate": len(wins) / len(trades) if trades else None,
        "profit_factor": (sum(wins) / -sum(losses)) if losses and sum(losses) < 0 else None,
        "avg_win": float(np.mean(wins)) if wins else None, "avg_loss": float(np.mean(losses)) if losses else None,
        "sharpe": float(daily.mean() / sd * np.sqrt(252)) if len(daily) > 20 and sd > 0 else None,
        "sortino": float(daily.mean() / dsd * np.sqrt(252)) if len(daily) > 20 and dsd and dsd > 0 else None,
        "max_drawdown": dd, "realized_gross": str(book.realized), "fees": str(book.fees),
        "note": "Sharpe/Sortino need > 20 daily observations",
    }


def overview(db: Database, now: datetime, quote_fn=None, usd_chf: Decimal = Decimal("0.80"), fx_fn=None,
             infra_monthly_chf: Decimal | None = None) -> dict:
    book = build_book(db)
    snap = db.q("SELECT * FROM equity_snapshots ORDER BY ts DESC LIMIT 1")
    origin = snap[0]["origin"] if snap else "NONE"
    equity = D(snap[0]["equity"]) if snap else D(db.get_state("start_capital", "0"))
    cash = D(snap[0]["cash"]) if snap else equity
    start = D(db.get_state("start_capital", "0"))
    starts = period_starts(now)
    ai_usd = sum((D(r["cost_usd"]) for r in db.q("SELECT cost_usd FROM ai_usage")), Decimal(0))
    ai_chf = (ai_usd * usd_chf).quantize(Decimal("0.01"))
    infra_state = db.get_state("infra_costs_chf")
    infra_is_estimate = infra_state is None
    if infra_state is not None:
        infra = D(infra_state)
    elif infra_monthly_chf:
        started = db.get_state("service_started_at")      # REAL wall-clock start of the service (never replay time)
        days = (datetime.now(timezone.utc) - datetime.fromisoformat(started)).total_seconds() / 86400 if started else 0
        infra = (infra_monthly_chf * D(str(max(days, 0))) / 30).quantize(Decimal("0.01"))
    else:
        infra = Decimal(0)
    deposits = sum((D(r["amount"]) for r in db.q("SELECT amount FROM ledger WHERE kind='deposit'")), Decimal(0))
    withdrawals = sum((D(r["amount"]) for r in db.q("SELECT amount FROM ledger WHERE kind='withdrawal'")), Decimal(0))
    unreal = Decimal(0)
    if quote_fn:
        for s, p in book.positions.items():
            fx = fx_fn(s) if fx_fn else Decimal(1)
            unreal += (quote_fn(s).bid * fx - p.avg_cost) * p.qty
    slippage_est = sum((D(r["qty"]) * D(r["price"]) * Decimal("0.0002") for r in db.q("SELECT qty, price FROM fills")), Decimal(0))
    net = equity - start - deposits + withdrawals - ai_chf - infra
    return {
        "origin": origin, "currency": "CHF", "as_of": to_zurich(now).isoformat(),
        "data_as_of": snap[0]["ts"] if snap else None,
        "start_capital": str(start), "equity": str(equity), "cash": str(cash), "invested": str(equity - cash),
        "pnl_today": str(pnl_since(db, equity, starts["day"])), "pnl_week": str(pnl_since(db, equity, starts["week"])),
        "pnl_month": str(pnl_since(db, equity, starts["month"])), "pnl_year": str(pnl_since(db, equity, starts["year"])),
        "realized_total": str(book.realized.quantize(Decimal("0.01"))), "unrealized": str(unreal.quantize(Decimal("0.01"))),
        "total_return_pct": str(((equity / start - 1) * 100).quantize(Decimal("0.01"))) if start else "0",
        "deposits": str(deposits), "withdrawals": str(withdrawals), "broker_fees": str(book.fees),
        "ai_costs_chf_estimate": str(ai_chf), "infra_costs_chf": str(infra), "infra_is_estimate": infra_is_estimate,
        "slippage_estimate": str(slippage_est.quantize(Decimal("0.01"))),
        "net_profit_after_costs": str(net.quantize(Decimal("0.01"))),
        "mode": db.get_state("mode"),
    }


def daily_report(db: Database, now: datetime, quote_fn=None) -> str:
    ov, perf = overview(db, now, quote_fn), performance(db)
    day = period_starts(now)["day"].isoformat()
    dec = db.q("SELECT decision, COUNT(*) n FROM decisions WHERE ts >= ? GROUP BY decision", (day,))
    rej = db.q("SELECT symbol, strategy, reasons FROM decisions WHERE ts >= ? AND decision != 'APPROVED' LIMIT 10", (day,))
    inc = db.q("SELECT component, severity, kind, status FROM incidents WHERE ts >= ?", (day,))
    ai = db.q("SELECT model, COUNT(*) n, SUM(CAST(cost_usd AS REAL)) c FROM ai_usage WHERE ts >= ? GROUP BY model", (day,))
    book = build_book(db)
    today_trades = [t for t in book.closed_trades if t["ts"] >= day]
    best = max(today_trades, key=lambda t: t["pnl_gross"] - t["fee"], default=None)
    worst = min(today_trades, key=lambda t: t["pnl_gross"] - t["fee"], default=None)
    L = [f"# Tagesbericht {to_zurich(now).date()} (Europe/Zurich)", "",
         f"**Datenherkunft:** {ov['origin']} – {'SIMULIERT, keine echten Gelder' if ov['origin'] != 'LIVE' else 'ECHTKONTO'}", "",
         "| Kennzahl | CHF |", "|---|---|"]
    for k in ("equity", "cash", "invested", "pnl_today", "realized_total", "unrealized", "broker_fees",
              "ai_costs_chf_estimate", "infra_costs_chf", "net_profit_after_costs"):
        L.append(f"| {k} | {ov[k]} |")
    L += ["", f"Abgeschlossene Trades heute: {len(today_trades)} "
              f"(Gewinner {sum(1 for t in today_trades if t['pnl_gross'] - t['fee'] > 0)})",
          f"Bester: {best['symbol'] + ' ' + str(best['pnl_gross'] - best['fee']) if best else '–'} · "
          f"Schlechtester: {worst['symbol'] + ' ' + str(worst['pnl_gross'] - worst['fee']) if worst else '–'}", "",
          "## Entscheidungen", *[f"- {r['decision']}: {r['n']}" for r in dec], "",
          "## Abgelehnte / nicht gehandelte Gelegenheiten",
          *[f"- {r['symbol']} [{r['strategy']}]: {'; '.join(json.loads(r['reasons'])[:3])}" for r in rej], "",
          "## Performance (gesamt)", *[f"- {k}: {v}" for k, v in perf.items()], "",
          "## Fehler / Incidents", *([f"- {r['component']} {r['severity']} {r['kind']} → {r['status']}" for r in inc] or ["- keine"]), "",
          "## KI-Nutzung", *([f"- {r['model']}: {r['n']} Aufrufe, {r['c']:.4f} USD" for r in ai] or ["- keine KI-Aufrufe"]), "",
          "## Strategien", *([f"- {r['name']}: {r['status']}" for r in db.q("SELECT name, status FROM strategy_registry")] or ["- keine validiert"]), "",
          "## Offene Risiken (Positionen)", *([f"- {s}: {p.qty} @ {p.avg_cost:.4f}" for s, p in book.positions.items()] or ["- keine offenen Positionen"]), "",
          "## Verbesserungen / Auto-Fixes", *([f"- {r['component']} {r['kind']}: {r['resolution']}" for r in db.q("SELECT component, kind, resolution FROM incidents WHERE status='RESOLVED' AND ts >= ?", (day,))] or ["- keine"]), "",
          f"## Systemzustand\n- Modus: {ov['mode']}\n- Audit-Kette intakt: {db.verify_audit_chain()}"]
    return "\n".join(L)


def export_csv(db: Database, table: str) -> str:
    allowed = {"orders", "fills", "decisions", "equity_snapshots", "ai_usage", "incidents", "ledger"}
    if table not in allowed:
        raise ValueError("table not exportable")
    rows = db.q(f"SELECT * FROM {table}")
    buf = io.StringIO()
    if rows:
        w = csv.writer(buf)
        w.writerow(rows[0].keys())
        for r in rows:
            w.writerow([r[k] for k in r.keys()])
    return buf.getvalue()


def write_daily_report(db: Database, now: datetime, out_dir: Path, quote_fn=None) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    p = out_dir / f"daily_{to_zurich(now).date()}.md"
    p.write_text(daily_report(db, now, quote_fn))
    return p


__all__ = ["overview", "performance", "daily_report", "export_csv", "write_daily_report", "timezone"]
