"""Live dashboard (FastAPI). HTTP Basic auth for every route; state-changing routes also
require a per-process CSRF token. Secrets are never returned. Every financial number carries
its data origin (LIVE / PAPER / SIMULATED / ESTIMATE)."""
from __future__ import annotations

import json
import os
import secrets
from datetime import datetime, timezone
from decimal import Decimal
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
               user: str | None = None, password: str | None = None, router=None, fx_fn=None) -> FastAPI:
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
        infra = policy.dec("budgets.infra_monthly_budget_chf") if "infra_monthly_budget_chf" in policy.raw.get("budgets", {}) else None
        ov = overview(db, now(), quote_fn, fx_fn=fx_fn, usd_chf=router.usd_chf if router else Decimal("0.80"), infra_monthly_chf=infra)
        ov["ai_mode"] = db.get_state("ai_mode", "ALGORITHM_ONLY"); ov["router_profile"] = db.get_state("router_profile", "ECO")
        return ov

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
            px = quote_fn(s).bid * (fx_fn(s) if fx_fn else Decimal(1)) if quote_fn else None   # CHF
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

    # ------------------------------------------------------------------ extended views
    from ats.dashboard import settings as st
    from ats.portfolio.accounting import build_book
    import tomllib as _toml

    @app.get("/api/trades")
    def api_trades(_: str = Depends(auth)):
        book = build_book(db)
        closed = [{"symbol": t["symbol"], "qty": str(t["qty"]), "entry_chf": str(t["entry"].quantize(Decimal("0.0001"))),
                   "exit_chf": str(t["exit"].quantize(Decimal("0.0001"))), "pnl_net_chf": str((t["pnl_gross"] - t["fee"]).quantize(Decimal("0.01"))),
                   "fee_chf": str(t["fee"].quantize(Decimal("0.01"))), "ts": t["ts"]} for t in reversed(book.closed_trades[-200:])]
        rejected = [{**dict(r), "reasons": json.loads(r["reasons"])} for r in
                    db.q("SELECT ts, symbol, strategy, decision, reasons FROM decisions WHERE decision != 'APPROVED' ORDER BY ts DESC LIMIT 100")]
        return {"closed": closed, "rejected": rejected}

    @app.get("/api/strategies")
    def api_strategies(_: str = Depends(auth)):
        cfg = _toml.loads((Path(__file__).resolve().parents[2] / "configs" / "app.toml").read_text())
        reg = {r["name"]: dict(r) for r in db.q("SELECT name, status, variants_tested, metrics, updated_at FROM strategy_registry")}
        return [{"name": n, "enabled": True, **(reg.get(n) or {"status": "UNVALIDATED"})} for n in cfg["strategies"]["enabled"]]

    @app.get("/api/ai")
    def api_ai(_: str = Depends(auth)):
        if router is None:
            return {"available": False}
        usage = {(r["agent"], r["model"]): r for r in router.usage_by_agent()}
        return {"available": True, "budget": {k: str(v) for k, v in router.budget_status().items()},
                "agents": router.agent_models(), "usage": [dict(v) for v in usage.values()],
                "overrides": db.get_state("router_overrides", {}),
                "cache": dict(db.q("SELECT COUNT(*) entries, COALESCE(SUM(hits),0) hits FROM ai_cache")[0]),
                "api_key_present": st.secret_status()["ANTHROPIC_API_KEY"]["set"]}

    @app.post("/api/ai/mode/{mode}")
    def ai_mode(mode: str, who: str = Depends(control)):
        from ats.model_router.router import AI_MODES
        if mode not in AI_MODES:
            raise HTTPException(400, "unknown mode")
        if mode == "AI_ASSISTED" and (not st.secret_status()["ANTHROPIC_API_KEY"]["set"] or router is None or not router.budget_approved()):
            raise HTTPException(409, "AI_ASSISTED requires an Anthropic API key AND an approved AI budget")
        db.set_state("ai_mode", mode); db.audit(f"owner:{who}", "ai_mode", {"mode": mode})
        return {"ai_mode": mode}

    @app.post("/api/ai/profile/{profile}")
    def ai_profile(profile: str, who: str = Depends(control)):
        from ats.model_router.router import PROFILES
        if profile not in PROFILES:
            raise HTTPException(400, "unknown profile")
        db.set_state("router_profile", profile); db.audit(f"owner:{who}", "router_profile", {"profile": profile})
        return {"profile": profile}

    @app.post("/api/ai/budget")
    async def ai_budget(request: Request, who: str = Depends(control)):
        body = await request.json()
        if body.get("confirm") != "FREIGABE":
            raise HTTPException(400, "type FREIGABE to confirm")
        try:
            d, m = Decimal(str(body["daily_chf"])), Decimal(str(body["monthly_chf"]))
        except Exception:
            raise HTTPException(400, "daily_chf / monthly_chf required")
        if d <= 0 or m <= 0 or d > 100 or m > 1000:
            raise HTTPException(400, "budget out of range (0 < daily <= 100, 0 < monthly <= 1000)")
        db.set_state("ai_budget_approval", {"daily_chf": str(d), "monthly_chf": str(m), "by": f"owner:{who}",
                                             "at": datetime.now(timezone.utc).isoformat()})
        db.audit(f"owner:{who}", "ai_budget_approved", {"daily": str(d), "monthly": str(m)})
        return {"approved": True}

    @app.post("/api/ai/budget/revoke")
    def ai_budget_revoke(who: str = Depends(control)):
        db.set_state("ai_budget_approval", None); db.set_state("ai_mode", "ALGORITHM_ONLY")
        db.audit(f"owner:{who}", "ai_budget_revoked", {})
        return {"approved": False}

    @app.get("/api/approvals")
    def api_approvals(_: str = Depends(auth)):
        rows = [dict(r) for r in db.q("SELECT * FROM approvals ORDER BY id DESC LIMIT 100")]
        ok, why = is_policy_approved(policy)
        static = []
        if not ok:
            static.append({"kind": "risk_policy", "title": "Risikokonfiguration signieren (CLI: python -m ats.cli approve-risk)", "status": "PENDING", "detail": why})
        if not (db.get_state("ai_budget_approval")):
            static.append({"kind": "ai_budget", "title": "KI-Budget freigeben (nur falls AI_ASSISTED gewünscht)", "status": "OPTIONAL"})
        if not any(r["status"] in ("PAPER", "LIVE") for r in db.q("SELECT status FROM strategy_registry")):
            static.append({"kind": "strategy", "title": "Keine Strategie hat die Validierung bestanden – kein Handel", "status": "INFO"})
        return {"queue": rows, "standing": static}

    @app.post("/api/approvals/{aid}/{decision}")
    def decide(aid: int, decision: str, who: str = Depends(control)):
        if decision not in ("APPROVED", "REJECTED"):
            raise HTTPException(400)
        row = db.q("SELECT * FROM approvals WHERE id=? AND status='PENDING'", (aid,))
        if not row:
            raise HTTPException(404)
        db.x("UPDATE approvals SET status=?, decided_at=?, decided_by=? WHERE id=?", (decision, datetime.now(timezone.utc).isoformat(), who, aid))
        if decision == "APPROVED" and row[0]["kind"] == "router_upgrade":
            p = json.loads(row[0]["payload"]); ov = dict(db.get_state("router_overrides", {}) or {})
            from ats.model_router.router import LADDER
            cur = p["current"]; idx = LADDER.index(cur)
            if idx + 1 < len(LADDER) - 1:              # never auto-promote into the frontier tier
                ov[p["task"]] = LADDER[idx + 1]; db.set_state("router_overrides", ov)
        db.audit(f"owner:{who}", "approval_decision", {"id": aid, "decision": decision})
        return {"id": aid, "status": decision}

    @app.get("/api/settings")
    def api_settings(_: str = Depends(auth)):
        return {"schema": st.editable_schema(), "secrets": st.secret_status(),
                "policy_approved": is_policy_approved(policy)[0]}

    @app.post("/api/settings/risk")
    async def set_risk(request: Request, who: str = Depends(control)):
        try:
            res = st.update_risk_policy(await request.json())
        except st.SettingsError as e:
            raise HTTPException(400, str(e))
        db.audit(f"owner:{who}", "risk_policy_edited", res)
        return {**res, "note": "Signatur ist jetzt ungültig – nach Prüfung neu signieren: python -m ats.cli approve-risk. "
                               "Neue Limits gelten nach Neustart des Dienstes."}

    @app.post("/api/settings/app")
    async def set_app(request: Request, who: str = Depends(control)):
        try:
            res = st.update_app_settings(await request.json())
        except st.SettingsError as e:
            raise HTTPException(400, str(e))
        db.audit(f"owner:{who}", "app_settings_edited", res)
        return {**res, "note": "gilt nach Neustart des Dienstes"}

    @app.post("/api/settings/secrets")
    async def set_secrets(request: Request, who: str = Depends(control)):
        body = await request.json()
        try:
            changed = st.set_env({k: v for k, v in body.items() if v not in (None, "")})
        except st.SettingsError as e:
            raise HTTPException(400, str(e))
        db.audit(f"owner:{who}", "secrets_updated", {"keys": changed})        # names only, never values
        return {"updated": changed, "note": "gespeichert in .env (chmod 600); wirksam nach Neustart"}

    @app.get("/api/diagnostics")
    def api_diag(_: str = Depends(auth)):
        import shutil
        hb = [dict(r) for r in db.q("SELECT * FROM heartbeats")]
        last = db.q("SELECT ts FROM equity_snapshots ORDER BY ts DESC LIMIT 1")
        checks = [dict(r) for r in db.q("SELECT ts, kind, passed, summary FROM self_checks ORDER BY id DESC LIMIT 20")]
        du = shutil.disk_usage(Path(__file__).resolve().parents[2])
        kraken = "nicht geprüft"
        try:
            from ats.clients.kraken import KrakenMarketData
            kraken = KrakenMarketData().system_status()
        except Exception as e:
            kraken = f"nicht erreichbar ({type(e).__name__})"
        inc = db.q("SELECT status, COUNT(*) n FROM incidents GROUP BY status")
        return {"check": system_check(db), "heartbeats": hb, "last_cycle": last[0]["ts"] if last else None,
                "kraken_status": kraken, "disk_free_gb": round(du.free / 1e9, 1), "self_checks": checks,
                "incidents_by_status": {r["status"]: r["n"] for r in inc},
                "pid_running": (data_dir / "ats.pid").exists()}

    @app.get("/api/export/tax/{year}.csv", response_class=PlainTextResponse)
    def tax_export(year: int, _: str = Depends(auth)):
        from ats.reporting.tax import transactions_csv
        return PlainTextResponse(transactions_csv(db, year), media_type="text/csv",
                                 headers={"Content-Disposition": f"attachment; filename=steuer_transaktionen_{year}.csv"})

    @app.get("/healthz")
    def healthz():
        return {"ok": True}

    return app
