"""iPhone status page: STATUS.md + equity.svg, rendered by the GitHub iOS app / github.com.

Designed for a phone screen: short tables, most important numbers first, clear data-origin
labels, and the control instructions (PAUSE / STOP files, "Run workflow" actions) at the bottom.
"""
from __future__ import annotations

import json
import re
from datetime import datetime
from decimal import Decimal
from pathlib import Path

from ats.core.clock import to_zurich
from ats.core.money import D
from ats.database.db import Database
from ats.portfolio.accounting import build_book
from ats.reporting.reports import equity_series, overview, performance

_ROOT = Path(__file__).resolve().parents[2]   # trading/ (for CHANGELOG + committed reports)


def _changelog_entries(n: int = 4) -> list[dict]:
    """The most recent CHANGELOG headings: what was improved / added / replaced / removed."""
    out: list[dict] = []
    try:
        for line in (_ROOT / "CHANGELOG.md").read_text(encoding="utf-8").splitlines():
            m = re.match(r"^##\s+(\S+)\s+[–-]\s+(\d{4}-\d{2}-\d{2})\s*(?:\((.+)\))?", line)
            if m:
                out.append({"version": m.group(1), "date": m.group(2), "title": (m.group(3) or "").strip()})
            if len(out) >= n:
                break
    except Exception:
        pass
    return out


def _latest_report_conclusion(pattern: str) -> str | None:
    """The 'Fazit' line of the newest report matching pattern under reports/ (honest status surface)."""
    try:
        files = sorted((_ROOT / "reports").glob(pattern))
        if not files:
            return None
        for line in reversed(files[-1].read_text(encoding="utf-8").splitlines()):
            if "Fazit" in line:
                return re.sub(r"[*_#`]", "", line).strip()
    except Exception:
        pass
    return None


def _zurich_date(ts: str) -> str:
    try:
        return to_zurich(datetime.fromisoformat(ts)).strftime("%Y-%m-%d")
    except Exception:
        return str(ts)[:10]


def calendar_month(db: Database, now: datetime) -> dict:
    """Per-day money for the current (Zurich) month: invested (light blue), profit (green), loss (red).
    Invested = sum of BUY fill notionals in CHF that day; profit/loss = realised net of closed trades
    by their exit day. Real data only — empty while the system has not traded."""
    month = to_zurich(now).strftime("%Y-%m")
    days: dict[str, dict] = {}
    rec = lambda d: days.setdefault(d, {"invested": 0.0, "profit": 0.0, "loss": 0.0})
    for f in db.q("SELECT side, qty, price, fx_to_chf, ts FROM fills WHERE side = 'BUY'"):
        d = _zurich_date(f["ts"])
        if d[:7] != month:
            continue
        rec(d)["invested"] += float(D(f["qty"]) * D(f["price"]) * D(f["fx_to_chf"] or 1))
    for t in build_book(db).closed_trades:
        d = _zurich_date(t["ts"])
        if d[:7] != month:
            continue
        net = float(t["pnl_gross"] - t["fee"])
        r = rec(d)
        if net >= 0:
            r["profit"] += net
        else:
            r["loss"] += -net
    for r in days.values():
        for k in r:
            r[k] = round(r[k], 2)
    return {"month": month, "days": days}


def price_history(symbols=("XBTUSD", "ETHUSD", "SOLUSD", "XRPUSD"), n: int = 90) -> dict:
    """Recent daily closes (USD) of the traded instruments from the cached Kraken archive — a market
    price curve that refreshes each run (not tick-by-tick; an artifact cannot stream a live feed)."""
    out: dict[str, list] = {}
    try:
        from ats.market_data import kraken_history as kh
        for s in symbols:
            p = _ROOT / "data" / "kraken" / "ohlcvt" / f"{s}_1440.csv"
            if not p.exists():
                continue
            df = kh.load_csv(p).tail(n)
            col = df["Close"] if "Close" in df.columns else df["close"]
            out[s] = [{"d": i.strftime("%Y-%m-%d"), "c": round(float(v), 2)} for i, v in col.items()]
    except Exception:
        pass
    return out


def expansion_status() -> dict:
    """Transparency block: version history + current honest status of the forecasting and strategy
    work. Everything is read from committed files; no fabricated numbers."""
    return {
        "changelog": _changelog_entries(),
        "forecast": _latest_report_conclusion("forecast_calibration_*.md"),
        "candidates": _latest_report_conclusion("candidate_strategies_*.md"),
    }

MODE_TEXT = {
    "PAPER_TRADING": "🟢 Paper Trading (simuliertes Geld)", "SHADOW_TRADING": "🔵 Shadow (nur Entscheidungen)",
    "PAUSED": "⏸️ Pausiert – keine neuen Positionen", "SAFE_MODE": "🟠 SAFE MODE – Störung, keine neuen Positionen",
    "EMERGENCY_STOP": "🔴 NOTFALLSTOPP", "RUNNING": "💰 LIVE (echtes Geld)",
}


def equity_svg(db: Database, width: int = 640, height: int = 220) -> str:
    eq = equity_series(db)
    if len(eq) < 2:
        return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="60" viewBox="0 0 {width} 60">'
                '<rect width="100%" height="100%" fill="#ffffff"/><text x="12" y="36" font-family="sans-serif" '
                'font-size="16" fill="#5d6673">Noch keine Kapitalentwicklung</text></svg>')
    eq = eq.resample("1D").last().dropna() if len(eq) > 400 else eq
    v = [float(x) for x in eq.values]
    lo, hi = min(v), max(v)
    pad = (hi - lo) * 0.1 or max(hi * 0.01, 1)
    lo, hi = lo - pad, hi + pad
    p = 36
    X = lambda i: p + (width - 2 * p) * i / max(1, len(v) - 1)
    Y = lambda y: height - 24 - (height - 48) * (y - lo) / (hi - lo)
    path = " ".join(("M" if i == 0 else "L") + f"{X(i):.1f},{Y(y):.1f}" for i, y in enumerate(v))
    start = v[0]
    color = "#1f8a4c" if v[-1] >= start else "#c23b30"
    d0, d1 = to_zurich(eq.index[0].to_pydatetime()).date(), to_zurich(eq.index[-1].to_pydatetime()).date()
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">'
            f'<rect width="100%" height="100%" fill="#ffffff"/>'
            f'<line x1="{p}" x2="{width - p}" y1="{Y(start):.1f}" y2="{Y(start):.1f}" stroke="#c9ced6" stroke-dasharray="4 4"/>'
            f'<path d="{path}" fill="none" stroke="{color}" stroke-width="2.5"/>'
            f'<text x="{p}" y="16" font-family="sans-serif" font-size="13" fill="#5d6673">CHF {v[-1]:,.2f} (Start {start:,.2f})</text>'
            f'<text x="{p}" y="{height - 6}" font-family="sans-serif" font-size="11" fill="#5d6673">{d0}</text>'
            f'<text x="{width - p}" y="{height - 6}" text-anchor="end" font-family="sans-serif" font-size="11" fill="#5d6673">{d1}</text>'
            '</svg>')


def _chf(x) -> str:
    try:
        return f"{Decimal(str(x)):,.2f}".replace(",", "'")
    except Exception:
        return str(x)


def status_markdown(db: Database, now: datetime, quote_fn=None, fx_fn=None, policy_ok: bool = False,
                    repo_url: str = "", state_branch: str = "trading-state", extra: dict | None = None) -> str:
    ov = overview(db, now, quote_fn, fx_fn=fx_fn)
    pf = performance(db)
    mode = ov.get("mode") or "?"
    z = to_zurich(now)
    L = ["# 📈 Trading-Status", "",
         f"**{MODE_TEXT.get(mode, mode)}**  ",
         f"Stand: {z:%d.%m.%Y %H:%M} (Zürich) · KI: {db.get_state('ai_mode', 'ALGORITHM_ONLY')} · Profil: {db.get_state('router_profile', 'ECO')}  ",
         f"Risikokonfiguration: {'✅ signiert' if policy_ok else '⚠️ nicht signiert (nur Paper möglich)'}", "",
         "| | CHF |", "|---|---:|",
         f"| **Portfoliowert** | **{_chf(ov['equity'])}** |",
         f"| Heute | {_chf(ov['pnl_today'])} |", f"| Woche | {_chf(ov['pnl_week'])} |",
         f"| Monat | {_chf(ov['pnl_month'])} |", f"| Jahr | {_chf(ov['pnl_year'])} |",
         f"| Verfügbar | {_chf(ov['cash'])} |", f"| Investiert | {_chf(ov['invested'])} |",
         f"| Gebühren | {_chf(ov['broker_fees'])} |", f"| KI-Kosten | {_chf(ov['ai_costs_chf_estimate'])} |",
         f"| Serverkosten | {_chf(ov['infra_costs_chf'])} |",
         f"| **Gewinn nach allen Kosten** | **{_chf(ov['net_profit_after_costs'])}** |", "",
         "![Kapitalentwicklung](equity.svg)", ""]
    book = build_book(db)
    meta = db.get_state("position_meta", {}) or {}
    L += ["## Offene Positionen"]
    if book.positions:
        L += ["| Paar | Menge | Einstand CHF | Stop |", "|---|---:|---:|---:|"]
        for s, p in book.positions.items():
            L.append(f"| {s} | {p.qty.normalize()} | {_chf(p.avg_cost)} | {meta.get(s, {}).get('stop', '–')} |")
    else:
        L.append("Keine.")
    closed = book.closed_trades[-5:]
    L += ["", "## Letzte abgeschlossene Trades"]
    if closed:
        L += ["| Paar | Netto CHF | Datum |", "|---|---:|---|"]
        for t in reversed(closed):
            L.append(f"| {t['symbol']} | {_chf(t['pnl_gross'] - t['fee'])} | {t['ts'][:10]} |")
    else:
        L.append("Noch keine.")
    L += ["", f"Trades gesamt: {pf['trades']} · Trefferquote: {pf['win_rate'] if pf['win_rate'] is not None else '–'} · "
              f"Max. Drawdown: {pf['max_drawdown']:.1%}", ""]
    dec = db.q("SELECT ts, symbol, strategy, decision, reasons FROM decisions ORDER BY ts DESC LIMIT 5")
    L += ["## Letzte Entscheidungen (warum (nicht) gehandelt wurde)"]
    if dec:
        for r in dec:
            reasons = json.loads(r["reasons"])[:2]
            L.append(f"- **{r['decision']}** {r['symbol']} ({r['strategy']}, {r['ts'][:10]}): {'; '.join(reasons) or '–'}")
    else:
        L.append("- Keine Signale – das System wartet (NO_TRADE ist eine gültige Entscheidung).")
    strat = db.q("SELECT name, status FROM strategy_registry")
    if strat:
        L += ["", "**Strategien:** " + ", ".join(f"{r['name']} = {r['status']}" for r in strat)]
    inc = db.q("SELECT ts, component, severity, kind, status FROM incidents WHERE status != 'RESOLVED' ORDER BY id DESC LIMIT 5")
    L += ["", "## Störungen"]
    L += [f"- {r['severity']} {r['component']}: {r['kind']} ({r['status']}, {r['ts'][:16]})" for r in inc] or ["- Keine offenen Störungen ✅"]
    if extra:
        L += ["", "## Letzter Lauf"] + [f"- {k}: {v}" for k, v in extra.items()]
    exp = expansion_status()
    L += ["", "## Erweiterungen & Status"]
    if exp["changelog"]:
        L += [f"- {c['version']} ({c['date']}): {c['title']}" for c in exp["changelog"][:4]]
    if exp["forecast"]:
        L.append(f"- Prognose: {exp['forecast']}")
    if exp["candidates"]:
        L.append(f"- Strategie-Kandidaten: {exp['candidates']}")
    if not (exp["changelog"] or exp["forecast"] or exp["candidates"]):
        L.append("- (keine)")
    actions = f"{repo_url}/actions/workflows/trading.yml" if repo_url else "Actions → trading"
    newfile = f"{repo_url}/new/{state_branch}" if repo_url else "Branch trading-state → Datei hinzufügen"
    L += ["", "---", "## 📱 Steuerung (GitHub-App)",
          f"- **Pausieren:** im Branch `{state_branch}` eine Datei `PAUSE` anlegen ([hier]({newfile})). Löschen = weiter.",
          "- **Notfallstopp:** Datei `STOP` anlegen. Löschen hebt nur einen per Datei ausgelösten Stopp auf.",
          f"- **Sofort ausführen / Aktionen:** [{'Workflow „trading“' if repo_url else actions}]({actions}) → *Run workflow* "
          "(Aktionen: cycle, pause, resume, emergency-stop, approve-risk, profile-eco/balanced/performance).",
          "- **Einstellungen ändern:** `trading/configs/risk_policy.toml` bearbeiten → danach *approve-risk* ausführen.",
          "", f"_Daten: Kraken Live-Kurse · Herkunft: {ov['origin']} · Paper = kein echtes Geld._"]
    return "\n".join(L) + "\n"


def dashboard_json(db: Database, now: datetime, quote_fn=None, fx_fn=None, policy_ok: bool = False,
                   extra: dict | None = None, **_) -> dict:
    """Compact machine-readable snapshot for the claude.ai dashboard (numbers only, no secrets)."""
    ov = overview(db, now, quote_fn, fx_fn=fx_fn)
    pf = performance(db)
    eq = equity_series(db)
    if len(eq) > 2:
        eq = eq.resample("1D").last().dropna()
    book = build_book(db)
    meta = db.get_state("position_meta", {}) or {}
    num = lambda x: None if x is None else float(x)
    return {
        "generated_at": now.isoformat(), "generated_at_zurich": to_zurich(now).strftime("%d.%m.%Y %H:%M"),
        "mode": ov.get("mode"), "origin": ov.get("origin"), "policy_signed": policy_ok,
        "ai_mode": db.get_state("ai_mode", "ALGORITHM_ONLY"), "router_profile": db.get_state("router_profile", "ECO"),
        "kpi": {k: num(ov[k]) for k in ("start_capital", "equity", "cash", "invested", "pnl_today", "pnl_week", "pnl_month",
                                        "pnl_year", "realized_total", "unrealized", "broker_fees", "ai_costs_chf_estimate",
                                        "infra_costs_chf", "net_profit_after_costs", "total_return_pct")},
        "performance": {k: (num(v) if isinstance(v, (int, float, Decimal)) else v) for k, v in pf.items()
                        if k in ("trades", "win_rate", "profit_factor", "sharpe", "sortino", "max_drawdown")},
        "equity": [{"d": to_zurich(t.to_pydatetime()).strftime("%Y-%m-%d"), "v": round(float(v), 2)} for t, v in eq.items()][-400:],
        "positions": [{"symbol": s, "qty": float(p.qty), "avg_cost_chf": round(float(p.avg_cost), 2),
                       "stop": meta.get(s, {}).get("stop"), "strategy": meta.get(s, {}).get("strategy")}
                      for s, p in book.positions.items()],
        "closed_trades": [{"symbol": t["symbol"], "net_chf": round(float(t["pnl_gross"] - t["fee"]), 2), "date": t["ts"][:10]}
                          for t in book.closed_trades[-20:]][::-1],
        "decisions": [{"date": r["ts"][:16], "symbol": r["symbol"], "strategy": r["strategy"], "decision": r["decision"],
                       "reasons": json.loads(r["reasons"])[:3]}
                      for r in db.q("SELECT ts, symbol, strategy, decision, reasons FROM decisions ORDER BY ts DESC LIMIT 15")],
        "strategies": [dict(r) for r in db.q("SELECT name, status FROM strategy_registry")],
        "incidents": [dict(r) for r in db.q("SELECT ts, component, severity, kind, status FROM incidents ORDER BY id DESC LIMIT 10")],
        "last_run": extra or {},
        "expansion": expansion_status(),
        "calendar": calendar_month(db, now),
        "prices": price_history(),
    }


def write_status(db: Database, out_dir: Path, now: datetime, **kw) -> list[Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "equity.svg").write_text(equity_svg(db))
    (out_dir / "STATUS.md").write_text(status_markdown(db, now, **kw))
    (out_dir / "dashboard.json").write_text(json.dumps(dashboard_json(db, now, **kw), ensure_ascii=False, indent=1, default=str))
    return [out_dir / "STATUS.md", out_dir / "equity.svg", out_dir / "dashboard.json"]
