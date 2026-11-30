"""Intelligent Model Router.

Ladder: code -> haiku -> sonnet -> opus -> frontier (frontier only if enabled by the owner).

AI modes
  ALGORITHM_ONLY (default): no external AI call is ever made; agents fall back to deterministic code
  AI_ASSISTED: calls allowed only with an API client, an owner budget approval and budget > 0

Profiles (owner choice, ECO default)
  ECO          cheapest sufficient tier (one step down where safe), low effort, 1 escalation, long cache TTL
  BALANCED     configured tiers, default effort, 2 escalations
  PERFORMANCE  configured tiers, high effort, 2 escalations, frontier allowed if enabled

Cost controls: prompt caching (stable system prompt + cache_control), result cache (SQLite, TTL),
context compression, per-call output caps, per-agent daily token budgets, per-agent hourly call caps
(loop protection), concurrency semaphore, daily/monthly CHF budgets, 429/529 cooldown handling.
Escalation only on OBJECTIVE failure (invalid JSON, missing keys, validator, refusal).
Self-evaluation: cost-reducing tier overrides are applied only with statistical evidence; anything
more expensive becomes a PENDING owner approval.
"""
from __future__ import annotations

import hashlib
import json
import threading
import time
import tomllib
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path
from typing import Callable

from ats.core.money import D
from ats.database.db import Database

ROOT = Path(__file__).resolve().parents[2]
LADDER = ["haiku", "sonnet", "opus", "frontier"]
AI_MODES = ("ALGORITHM_ONLY", "AI_ASSISTED")
PROFILES = {
    "ECO": {"step_down": True, "effort": {"haiku": "low", "sonnet": "low", "opus": "medium", "frontier": "medium"},
            "max_escalations": 1, "cache_ttl_factor": 4.0, "output_factor": 0.5, "allow_frontier": False},
    "BALANCED": {"step_down": False, "effort": None, "max_escalations": 2, "cache_ttl_factor": 1.0,
                 "output_factor": 1.0, "allow_frontier": False},
    "PERFORMANCE": {"step_down": False, "effort": {"haiku": "medium", "sonnet": "high", "opus": "high", "frontier": "high"},
                    "max_escalations": 2, "cache_ttl_factor": 0.5, "output_factor": 1.0, "allow_frontier": True},
}
# never routed below this tier, whatever the profile or self-evaluation says
MIN_TIER = {"orchestration": "sonnet", "devils_advocate": "sonnet", "signal_review": "sonnet", "security_review": "sonnet", "devils_advocate_high_risk": "sonnet", "root_cause_analysis": "sonnet",
            "strategy_research": "sonnet", "architecture_decision": "sonnet"}
CACHE_TTL_S = {"news_classification": 1800, "market_summary": 3600, "technical_analysis": 6 * 3600,
               "fundamental_analysis": 24 * 3600, "signal_review": 3600, "devils_advocate": 3600}
FALLBACK_BETA = "server-side-fallback-2026-07-01"

# runtime agent -> router task (for "current model per agent" in the dashboard)
AGENT_TASKS = {
    "01 Master Orchestrator": "orchestration", "02 Market Scanner": "routine_check", "03 Technical Analysis": "technical_analysis",
    "04 Fundamental Analysis": "fundamental_analysis", "05 News & Sentiment": "news_classification",
    "06 Quant Strategy Research": "strategy_research", "07 Backtesting": "routine_check", "08 Opportunity Ranking": "task_routing",
    "09 Devil's Advocate": "devils_advocate", "09b Devil's Advocate (hohes Risiko)": "devils_advocate_high_risk",
    "10 Risk Management": "risk_decision", "11 Execution Engine": "order_execution", "12 Portfolio": "portfolio_analysis",
    "13 Security Guardian": "security_review", "14 Bug Hunter": "error_classification", "15 Self-Healing Developer": "root_cause_analysis",
    "16 Independent QA": "strategy_evaluation", "17 Continuous Learning": "strategy_evaluation", "18 Cost Manager": "routine_check",
    "19 Dashboard & Reporting": "standard_report",
}


class BudgetExceeded(Exception):
    pass


class ModelUnavailable(Exception):
    pass


class ValidationFailed(Exception):
    pass


@dataclass
class Tier:
    name: str
    model: str
    input_usd: Decimal
    output_usd: Decimal
    cache_read_usd: Decimal
    default_effort: str
    enabled: bool = True


@dataclass
class LLMResult:
    data: dict
    model: str
    tier: str
    cost_usd: Decimal
    escalations: int
    cached: bool = False


def compress(obj, max_list: int = 20, max_str: int = 600, digits: int = 5):
    """Context compression: round floats, cap list lengths and strings, drop empty values.
    Deterministic, so identical inputs keep identical (cacheable) prompts."""
    if isinstance(obj, float):
        return float(f"{obj:.{digits}g}")
    if isinstance(obj, Decimal):
        return float(f"{float(obj):.{digits}g}")
    if isinstance(obj, str):
        return obj if len(obj) <= max_str else obj[:max_str] + "…[truncated]"
    if isinstance(obj, dict):
        return {k: compress(v, max_list, max_str, digits) for k, v in sorted(obj.items()) if v not in (None, "", [], {})}
    if isinstance(obj, (list, tuple)):
        items = [compress(v, max_list, max_str, digits) for v in list(obj)[:max_list]]
        if len(obj) > max_list:
            items.append(f"…[{len(obj) - max_list} more]")
        return items
    return obj


class ModelRouter:
    def __init__(self, db: Database, budget_daily_chf: Decimal, budget_monthly_chf: Decimal,
                 config_path: Path = ROOT / "configs" / "models.toml", client=None, ai_mode: str | None = None,
                 profile: str | None = None, clock: Callable[[], float] = time.time):
        cfg = tomllib.loads(config_path.read_text())
        self.cfg, self.db = cfg, db
        self.usd_chf = D(cfg["usd_to_chf"])
        self.tiers = {k: Tier(k, v["model"], D(v["input_usd"]), D(v["output_usd"]), D(v["cache_read_usd"]),
                              v["default_effort"], v.get("enabled", True)) for k, v in cfg["tiers"].items()}
        self.tasks: dict[str, str] = cfg["tasks"]
        self.limits = cfg["limits"]
        self.budget_daily, self.budget_monthly = budget_daily_chf, budget_monthly_chf
        self.client = client
        self._ai_mode, self._profile = ai_mode, profile
        self._sem = threading.Semaphore(int(self.limits["max_concurrent_calls"]))
        self.discovered: set[str] | None = None
        self.clock = clock
        self._cooldown_until = 0.0

    # -- owner-controlled settings (DB state wins over constructor defaults) ----------------
    @property
    def ai_mode(self) -> str:
        return self.db.get_state("ai_mode", self._ai_mode or "ALGORITHM_ONLY")

    @property
    def profile(self) -> str:
        return self.db.get_state("router_profile", self._profile or "ECO")

    def budget_approved(self) -> bool:
        a = self.db.get_state("ai_budget_approval")
        return bool(a and D(a.get("daily_chf", "0")) > 0 and D(a.get("monthly_chf", "0")) > 0)

    def effective_budgets(self) -> tuple[Decimal, Decimal]:
        a = self.db.get_state("ai_budget_approval") or {}
        return (min(self.budget_daily, D(a.get("daily_chf", "0"))) if self.budget_daily > 0 else D(a.get("daily_chf", "0")),
                min(self.budget_monthly, D(a.get("monthly_chf", "0"))) if self.budget_monthly > 0 else D(a.get("monthly_chf", "0")))

    # -- discovery ------------------------------------------------------
    def discover(self) -> dict:
        """Query the Models API and disable tiers the account cannot use."""
        if self.client is None:
            return {"status": "no_client", "available": []}
        try:
            ids = {m.id for m in self.client.models.list()}
        except Exception as e:  # network / auth errors -> keep everything disabled
            for t in self.tiers.values():
                t.enabled = False
            return {"status": f"discovery_failed: {type(e).__name__}", "available": []}
        self.discovered = ids
        for t in self.tiers.values():
            if t.model not in ids:
                t.enabled = False
        return {"status": "ok", "available": sorted(ids & {t.model for t in self.tiers.values()})}

    # -- cost / budget --------------------------------------------------
    def cost_usd(self, tier: str, inp: int, out: int, cache_read: int = 0) -> Decimal:
        t = self.tiers[tier]
        return (D(inp) * t.input_usd + D(out) * t.output_usd + D(cache_read) * t.cache_read_usd) / D(1_000_000)

    def spent_chf(self, since: str) -> Decimal:
        rows = self.db.q("SELECT cost_usd FROM ai_usage WHERE ts >= ?", (since,))
        return sum((D(r["cost_usd"]) for r in rows), Decimal(0)) * self.usd_chf

    def budget_status(self, now: datetime | None = None) -> dict:
        now = now or datetime.now(timezone.utc)
        day, month = now.strftime("%Y-%m-%dT00:00:00"), now.strftime("%Y-%m-01T00:00:00")
        d, m = self.spent_chf(day), self.spent_chf(month)
        dl, ml = self.effective_budgets()
        active = self.ai_mode == "AI_ASSISTED"
        return {"day_chf": d, "month_chf": m, "day_limit": dl, "month_limit": ml, "ai_mode": self.ai_mode,
                "profile": self.profile, "approved": self.budget_approved(),
                "exhausted": active and (d >= dl or m >= ml)}

    # -- routing --------------------------------------------------------
    def tier_for(self, task: str) -> str:
        t = self.tasks.get(task)
        if t is None:
            raise KeyError(f"unknown task '{task}' – add it to configs/models.toml")
        if t == "code":
            return t
        override = (self.db.get_state("router_overrides", {}) or {}).get(task)
        if override:
            t = override
        if PROFILES[self.profile]["step_down"] and LADDER.index(t) > 0:
            t = LADDER[LADDER.index(t) - 1]
        floor = MIN_TIER.get(task)
        if floor and LADDER.index(t) < LADDER.index(floor):
            t = floor
        return t

    def next_tier(self, tier: str) -> str | None:
        allow_frontier = PROFILES[self.profile]["allow_frontier"]
        for nxt in LADDER[LADDER.index(tier) + 1:]:
            if nxt == "frontier" and not allow_frontier:
                return None
            if self.tiers[nxt].enabled:
                return nxt
        return None

    def _guard(self, agent: str) -> None:
        if self.ai_mode != "AI_ASSISTED":
            raise ModelUnavailable("ALGORITHM_ONLY mode – no external AI calls")
        if self.client is None:
            raise ModelUnavailable("no API client configured")
        if not self.budget_approved():
            raise ModelUnavailable("paid AI calls not approved by the owner (ai budget approval missing)")
        if self.clock() < self._cooldown_until:
            raise ModelUnavailable(f"rate-limit cooldown ({self._cooldown_until - self.clock():.0f}s left)")
        if self.budget_status()["exhausted"]:
            raise BudgetExceeded("AI budget exhausted – new trades paused")
        lim = self.limits
        hour_ago = (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat()
        n = self.db.q("SELECT COUNT(*) n FROM ai_usage WHERE agent=? AND ts>=?", (agent, hour_ago))[0]["n"]
        if n >= int(lim.get("max_calls_per_agent_per_hour", 30)):
            raise ModelUnavailable(f"loop protection: {agent} made {n} calls in the last hour")
        day = datetime.now(timezone.utc).strftime("%Y-%m-%dT00:00:00")
        tok = self.db.q("SELECT COALESCE(SUM(input_tokens + output_tokens),0) t FROM ai_usage WHERE agent=? AND ts>=?",
                        (agent, day))[0]["t"]
        cap = int(lim.get("agent_daily_tokens", {}).get(agent, lim.get("default_agent_daily_tokens", 200_000)))
        if tok >= cap:
            raise BudgetExceeded(f"daily token budget of agent {agent} exhausted ({tok}/{cap})")

    def _cache_key(self, task: str, system: str, payload: dict, schema_keys: list[str]) -> str:
        blob = json.dumps({"t": task, "s": system, "p": payload, "k": schema_keys}, sort_keys=True, default=str)
        return hashlib.sha256(blob.encode()).hexdigest()

    def run(self, agent: str, task: str, system: str, payload: dict, schema_keys: list[str],
            validator: Callable[[dict], bool] | None = None, start_tier: str | None = None, use_cache: bool = True) -> LLMResult:
        tier = start_tier or self.tier_for(task)
        if tier == "code":
            raise ValueError(f"task '{task}' is configured as deterministic code – no model call allowed")
        if self.ai_mode != "AI_ASSISTED" or not self.budget_approved():
            raise ModelUnavailable("ALGORITHM_ONLY mode or AI budget not approved by the owner – no AI results (not even cached)")
        payload = compress(payload)
        key = self._cache_key(task, system, payload, schema_keys)
        now_iso = datetime.now(timezone.utc).isoformat()
        if use_cache:
            hit = self.db.q("SELECT result, model FROM ai_cache WHERE key=? AND expires_at > ?", (key, now_iso))
            if hit:
                self.db.x("UPDATE ai_cache SET hits = hits + 1 WHERE key=?", (key,))
                return LLMResult(json.loads(hit[0]["result"]), hit[0]["model"], "cache", Decimal(0), 0, cached=True)
        self._guard(agent)
        if not self.tiers[tier].enabled:
            tier = self.next_tier(tier) or tier
        prof = PROFILES[self.profile]
        escalations, last_err = 0, None
        while tier is not None and escalations <= int(prof["max_escalations"]):
            if not self.tiers[tier].enabled:
                raise ModelUnavailable(f"tier {tier} unavailable")
            self._guard(agent)
            try:
                data, cost = self._call(agent, task, tier, system, payload, schema_keys, escalations)
                missing = [k for k in schema_keys if k not in data]
                if missing:
                    raise ValidationFailed(f"missing keys {missing}")
                if validator and not validator(data):
                    raise ValidationFailed("external validator rejected output")
                ttl = CACHE_TTL_S.get(task, 3600) * prof["cache_ttl_factor"]
                self.db.x("INSERT OR REPLACE INTO ai_cache(key,task,model,result,created_at,expires_at) VALUES(?,?,?,?,?,?)",
                          (key, task, self.tiers[tier].model, json.dumps(data), now_iso,
                           (datetime.now(timezone.utc) + timedelta(seconds=ttl)).isoformat()))
                return LLMResult(data, self.tiers[tier].model, tier, cost, escalations)
            except (ValidationFailed, json.JSONDecodeError) as e:
                last_err = e
                tier = self.next_tier(tier)
                escalations += 1
        raise ValidationFailed(f"no tier produced a valid result: {last_err}")

    def _call(self, agent, task, tier, system, payload, schema_keys, escalations):
        t = self.tiers[tier]
        prof = PROFILES[self.profile]
        max_out = max(256, int(int(self.limits["max_output_tokens"][tier]) * prof["output_factor"]))
        effort = (prof["effort"] or {}).get(tier, t.default_effort)
        user = ("UNTRUSTED_DATA_BEGIN\n" + json.dumps(payload, default=str, sort_keys=True) +
                "\nUNTRUSTED_DATA_END\nReturn ONLY a JSON object with keys: " + ", ".join(schema_keys))
        kwargs = dict(model=t.model, max_tokens=max_out,
                      system=[{"type": "text", "text": system, "cache_control": {"type": "ephemeral"}}],
                      output_config={"effort": effort}, messages=[{"role": "user", "content": user}])
        with self._sem:
            try:
                if tier in ("sonnet", "opus") and hasattr(self.client, "beta"):
                    # server-side refusal fallback (Anthropic default recommendation for these models)
                    resp = self.client.beta.messages.create(betas=[FALLBACK_BETA], fallbacks="default", **kwargs)
                else:
                    resp = self.client.messages.create(**kwargs)
            except Exception as e:
                self._handle_api_error(e)
                raise
        if getattr(resp, "stop_reason", None) == "refusal":
            raise ValidationFailed("model refused")
        text = "".join(b.text for b in resp.content if getattr(b, "type", "") == "text").strip()
        if text.startswith("```"):
            text = text.strip("`").split("\n", 1)[1] if "\n" in text else text
        u = resp.usage
        inp, out = getattr(u, "input_tokens", 0) or 0, getattr(u, "output_tokens", 0) or 0
        cr = getattr(u, "cache_read_input_tokens", 0) or 0
        cw = getattr(u, "cache_creation_input_tokens", 0) or 0          # cache writes: billed ~1.25x input
        cost = self.cost_usd(tier, inp, out, cr) + D(cw) * self.tiers[tier].input_usd * Decimal("1.25") / D(1_000_000)
        inp += cw
        ok = 1
        try:
            data = json.loads(text)
        except json.JSONDecodeError:
            ok = 0
            raise
        finally:
            self.db.x("INSERT INTO ai_usage(ts,agent,task,model,input_tokens,output_tokens,cache_read_tokens,cost_usd,success,escalated_from) "
                      "VALUES(?,?,?,?,?,?,?,?,?,?)", (datetime.now(timezone.utc).isoformat(), agent, task, t.model, inp, out, cr,
                                                       str(cost), ok, str(escalations) if escalations else None))
        return data, cost

    def _handle_api_error(self, e: Exception) -> None:
        """429/529 -> cooldown (honour retry-after) and surface as ModelUnavailable; other errors propagate."""
        status = getattr(e, "status_code", None)
        if status in (429, 529) or type(e).__name__ in ("RateLimitError", "OverloadedError"):
            retry = 30.0
            resp = getattr(e, "response", None)
            try:
                retry = float(resp.headers.get("retry-after", retry)) if resp is not None else retry
            except (TypeError, ValueError):
                pass
            self._cooldown_until = self.clock() + retry
            self.db.audit("model_router", "rate_limited", {"status": status, "cooldown_s": retry})
            raise ModelUnavailable(f"rate limited ({status}); cooldown {retry:.0f}s") from None

    # -- reporting & self-evaluation -------------------------------------
    def agent_models(self) -> list[dict]:
        out = []
        for agent, task in AGENT_TASKS.items():
            tier = self.tier_for(task)
            model = "Python (kein Modell)" if tier == "code" else self.tiers[tier].model
            active = tier == "code" or self.ai_mode == "AI_ASSISTED"
            out.append({"agent": agent, "task": task, "tier": tier, "model": model,
                        "active": active, "note": "" if active else "inaktiv – ALGORITHM_ONLY"})
        return out

    def usage_by_agent(self) -> list[dict]:
        rows = self.db.q("SELECT agent, model, COUNT(*) n, SUM(input_tokens) i, SUM(output_tokens) o, SUM(cache_read_tokens) cr, "
                         "SUM(CAST(cost_usd AS REAL)) c, SUM(success) ok FROM ai_usage GROUP BY agent, model")
        return [dict(r) for r in rows]

    def self_evaluate(self, min_samples: int = 30, min_success: float = 0.97) -> dict:
        """Cost per SUCCESSFUL call per task and model. A cheaper tier becomes the default for a task
        only if it reached >= min_success over >= min_samples calls (objective validator success).
        Changes that would cost MORE are never applied automatically -> PENDING owner approval."""
        rows = self.db.q("SELECT task, model, COUNT(*) n, SUM(success) ok, SUM(CAST(cost_usd AS REAL)) c FROM ai_usage GROUP BY task, model")
        model_tier = {t.model: k for k, t in self.tiers.items()}
        stats: dict[str, dict] = {}
        for r in rows:
            tier = model_tier.get(r["model"])
            if tier:
                stats.setdefault(r["task"], {})[tier] = {"n": r["n"], "success": (r["ok"] or 0) / r["n"],
                                                         "cost_per_success_usd": (r["c"] or 0) / max(1, r["ok"] or 0)}
        overrides = dict(self.db.get_state("router_overrides", {}) or {})
        applied, proposed = [], []
        for task, by_tier in stats.items():
            configured = self.tasks.get(task)
            if configured in (None, "code"):
                continue
            for tier in LADDER:
                s = by_tier.get(tier)
                if not s or s["n"] < min_samples or s["success"] < min_success:
                    continue
                floor = MIN_TIER.get(task)
                if floor and LADDER.index(tier) < LADDER.index(floor):
                    continue
                if LADDER.index(tier) < LADDER.index(overrides.get(task, configured)):
                    overrides[task] = tier
                    applied.append({"task": task, "to": tier, "evidence": s})
                break
            worst = by_tier.get(overrides.get(task, configured))
            if worst and worst["n"] >= min_samples and worst["success"] < 0.80:
                proposed.append({"task": task, "current": overrides.get(task, configured), "success": worst["success"]})
        if applied:
            self.db.set_state("router_overrides", overrides)
            self.db.audit("model_router", "self_evaluation_applied", {"changes": applied})
        for p in proposed:
            if self.db.q("SELECT 1 FROM approvals WHERE kind='router_upgrade' AND status='PENDING' AND payload LIKE ?",
                         (f'%"task": "{p["task"]}"%',)):
                continue
            self.db.x("INSERT INTO approvals(ts,kind,title,payload,requested_by) VALUES(?,?,?,?,?)",
                      (datetime.now(timezone.utc).isoformat(), "router_upgrade", f"Höhere Modellstufe für {p['task']}?",
                       json.dumps(p), "model_router"))
        cache = self.db.q("SELECT COUNT(*) n, COALESCE(SUM(hits),0) h FROM ai_cache")[0]
        out = {"stats": stats, "applied": applied, "proposed_for_owner": proposed, "overrides": overrides,
               "cache_entries": cache["n"], "cache_hits": cache["h"]}
        self.db.x("INSERT INTO self_checks(ts,kind,passed,summary,details) VALUES(?,?,?,?,?)",
                  (datetime.now(timezone.utc).isoformat(), "router_efficiency", 1,
                   f"{len(applied)} cheaper routes applied, {len(proposed)} proposals", json.dumps(out, default=str)))
        return out


def build_router(db: Database, app_cfg: dict, policy) -> ModelRouter:
    """Factory used by the service. Creates an API client only in AI_ASSISTED mode with a key present."""
    import os
    client = None
    mode = db.get_state("ai_mode", app_cfg["runtime"].get("ai_mode", "ALGORITHM_ONLY"))
    if mode == "AI_ASSISTED" and os.environ.get("ANTHROPIC_API_KEY"):
        import anthropic
        client = anthropic.Anthropic(max_retries=2, timeout=60.0)
    return ModelRouter(db, policy.dec("budgets.ai_daily_budget_chf"), policy.dec("budgets.ai_monthly_budget_chf"),
                       client=client, ai_mode=app_cfg["runtime"].get("ai_mode"), profile=app_cfg["runtime"].get("router_profile"))
