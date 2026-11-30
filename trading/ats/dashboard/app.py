"""Live dashboard (FastAPI). HTTP Basic auth for every route; state-changing routes also
require a per-process CSRF token. Secrets are never returned. Every financial number carries
its data origin (LIVE / PAPER / SIMULATED / ESTIMATE)."""
from __future__ import annotations

import json
import os
import secrets
from datetime import datetime, timezone
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import HTMLResponse, PlainTextResponse
from fastapi.security import HTTPBasic, HTTPBasicCredentials

from ats.core.types import OperatingMode as M
from ats.database.db import Database
from ats.monitoring.health import system_check
from ats.reporting.reports import equity_series, export_csv, overview, performance
from ats.risk_management.kill_switch import ModeError, ModeManager
from ats.risk_management.policy import RiskPolicy, is_policy_approved

STATIC = Path(__file__).parent / "static"
AGENT_DIR = Path(__file__).resolve().parents[2] / ".claude" / "agents"


def _agents_catalog() -> list[dict]:
    out = []
    for p in sorted(AGENT_DIR.glob("*.md")):
        meta = {}
        txt = p.read_text().split("---")
        if len(txt) >= 3:
            for line in txt[1].strip().splitlines():
                if ":" in line:
                    k, v = line.split(":", 1)
                    meta[k.strip()] = v.strip()
        out.append({"name": meta.get("name", p.stem), "model": meta.get("model", "-"),
                    "description": meta.get("description", "")[:160]})
    return out


def create_app(db: Database, policy: RiskPolicy, data_dir: Path, quote_fn=None,
               user: str | None = None, password: str | None = None) -> FastAPI:
    user = user or os.environ.get("DASHBOARD_USER")
    password = password or os.environ.get("DASHBOARD_PASSWORD")
    if not user or not password or len(password) < 12:
        raise RuntimeError("DASHBOARD_USER and DASHBOARD_PASSWORD (>= 12 chars) must be set")
    app = FastAPI(title="ATS Dashboard", docs_url=None, redoc_url=None, openapi_url=None)
    basic = HTTPBasic()
    csrf = secrets.token_urlsafe(24)
    modes = ModeManager(db, data_dir)

    def auth(c: HTTPBasicCredentials = Depends(basic)) -> str:
        ok = secrets.compare_digest(c.username.encode(), user.encode()) and secrets.compare_digest(c.password.encode(), password.encode())
        if not ok:
            db.audit("dashboard", "auth_failed", {"user": c.username[:40]})
            raise HTTPException(401, "unauthorized", headers={"WWW-Authenticate": "Basic"})
        return c.username

    def control(request: Request, who: str = Depends(auth)) -> str:
        if not secrets.compare_digest(request.headers.get("x-ats-csrf", ""), csrf):
            raise HTTPException(403, "csrf")
        return who

    @app.middleware("http")
    async def headers(request: Request, call_next):
        r = await call_next(request)
        r.headers["Content-Security-Policy"] = "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'"
        r.headers["X-Frame-Options"] = "DENY"
        r.headers["X-Content-Type-Options"] = "nosniff"
        r.headers["Referrer-Policy"] = "no-referrer"
        return r

    now = lambda: datetime.now(timezone.utc)

    @app.get("/", response_class=HTMLResponse)
    def index(_: str = Depends(auth)):
        return (STATIC / "index.html").read_text().replace("__CSRF__", csrf)

    @app.get("/api/overview")
    def api_overview(_: str = Depends(auth)):
        return overview(db, now(), quote_fn)

    @app.get("/api/performance")
    def api_perf(_: str = Depends(auth)):
        return performance(db)

    @app.get("/api/equity")
    def api_equity(_: str = Depends(auth)):
        eq = equity_series(db)
        if eq.empty:
            return {"points": []}
        dd = (eq / eq.cummax() - 1)
        step = max(1, len(eq) // 400)
        return {"points": [{"t": t.isoformat(), "equity": float(v), "dd": float(dd.iloc[i])}
                           for i, (t, v) in enumerate(eq.items()) if i % step == 0 or i == len(eq) - 1]}

    @app.get("/api/positions")
    def api_positions(_: str = Depends(auth)):
        from ats.portfolio.accounting import build_book
        meta = db.get_state("position_meta", {})
        out = []
        for s, p in build_book(db).positions.items():
            px = quote_fn(s).bid if quote_fn else None
            out.append({"symbol": s, "qty": str(p.qty), "avg_cost": str(p.avg_cost.quantize(__import__('decimal').Decimal('0.0001'))),
                        "price": str(px) if px else None, "stop": meta.get(s, {}).get("stop"),
                        "strategy": meta.get(s, {}).get("strategy"),
                        "unrealized": str(((px - p.avg_cost) * p.qty).quantize(__import__('decimal').Decimal('0.01'))) if px else None})
        return out

    @app.get("/api/orders")
    def api_orders(_: str = Depends(auth)):
        return [dict(r) for r in db.q("SELECT client_order_id,symbol,side,qty,limit_price,filled_qty,avg_fill_price,fees,status,origin,updated_at FROM orders ORDER BY updated_at DESC LIMIT 100")]

    @app.get("/api/decisions")
    def api_decisions(_: str = Depends(auth)):
        rows = db.q("SELECT decision_id, ts, symbol, strategy, decision, reasons FROM decisions ORDER BY ts DESC LIMIT 100")
        return [{**dict(r), "reasons": json.loads(r["reasons"])} for r in rows]

    @app.get("/api/decision/{decision_id}")
    def api_decision(decision_id: str, _: str = Depends(auth)):
        r = db.q("SELECT record FROM decisions WHERE decision_id=?", (decision_id,))
        if not r:
            raise HTTPException(404)
        return json.loads(r[0]["record"])

    @app.get("/api/agents")
    def api_agents(_: str = Depends(auth)):
        usage = [dict(r) for r in db.q("SELECT agent, model, COUNT(*) calls, SUM(input_tokens) input_tokens, SUM(output_tokens) output_tokens, "
                                       "SUM(cache_read_tokens) cache_read, SUM(CAST(cost_usd AS REAL)) cost_usd, "
                                       "SUM(CASE WHEN escalated_from IS NOT NULL THEN 1 ELSE 0 END) escalations FROM ai_usage GROUP BY agent, model")]
        hb = [dict(r) for r in db.q("SELECT * FROM heartbeats")]
        return {"catalog": _agents_catalog(), "usage": usage, "heartbeats": hb}

    @app.get("/api/system")
    def api_system(_: str = Depends(auth)):
        ok, why = is_policy_approved(policy)
        inc = [dict(r) for r in db.q("SELECT * FROM incidents ORDER BY id DESC LIMIT 50")]
        strat = [dict(r) for r in db.q("SELECT name, version, status, variants_tested, metrics, updated_at FROM strategy_registry")]
        return {"mode": modes.mode.value, "kill_file": modes.kill_file.exists(), "policy_approved": ok, "policy_status": why,
                "policy_sha256": policy.sha256[:16], "check": system_check(db), "incidents": inc, "strategies": strat,
                "live_trading_enabled": False}

    @app.get("/api/risk-policy")
    def api_policy(_: str = Depends(auth)):
        return {"policy": policy.raw, "approved": is_policy_approved(policy)[0],
                "note": "Read-only. Changes require editing configs/risk_policy.toml and owner re-approval (CLI)."}

    @app.post("/api/control/pause")
    def pause(who: str = Depends(control)):
        try:
            modes.system_transition(M.PAUSED, f"dashboard pause by {who}")
        except ModeError as e:
            raise HTTPException(409, str(e))
        return {"mode": modes.mode.value}

    @app.post("/api/control/emergency-stop")
    def estop(who: str = Depends(control)):
        modes.emergency_stop(f"dashboard emergency stop by {who}", actor=f"owner:{who}")
        return {"mode": modes.mode.value}

    @app.post("/api/control/mode/{target}")
    def set_mode(target: str, who: str = Depends(control)):
        try:
            t = M(target)
        except ValueError:
            raise HTTPException(400, "unknown mode")
        if t == M.RUNNING:
            raise HTTPException(403, "live mode cannot be enabled from the dashboard in this build – see RISK_POLICY.md")
        ok, _ = is_policy_approved(policy)
        try:
            modes.owner_set_mode(t, owner_verified=True, policy_approved=ok, reason=f"dashboard by {who}")
        except ModeError as e:
            raise HTTPException(409, str(e))
        return {"mode": modes.mode.value}

    @app.get("/api/export/{table}.csv", response_class=PlainTextResponse)
    def export(table: str, _: str = Depends(auth)):
        try:
            return PlainTextResponse(export_csv(db, table), media_type="text/csv",
                                     headers={"Content-Disposition": f"attachment; filename={table}.csv"})
        except ValueError:
            raise HTTPException(404)

    @app.get("/healthz")
    def healthz():
        return {"ok": True}

    return app
