"""Intelligent Model Router.

Escalation ladder: code -> haiku -> sonnet -> opus -> frontier (if enabled).
* chooses the cheapest tier configured for a task
* escalates only on objective failure (schema validation failed, contradictory output,
  explicit validator rejection) – never on the model's self-assessment
* enforces per-call token caps, daily/monthly budgets (hard stop), concurrency limit
* logs every call (tokens, cache hits, cost) to the ai_usage table
* when no model is reachable or the budget is exhausted it raises; the orchestrator then
  blocks NEW positions (deterministic protections keep running)
"""
from __future__ import annotations

import json
import threading
import tomllib
from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
from typing import Callable

from ats.core.money import D
from ats.database.db import Database

ROOT = Path(__file__).resolve().parents[2]
LADDER = ["haiku", "sonnet", "opus", "frontier"]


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


class ModelRouter:
    def __init__(self, db: Database, budget_daily_chf: Decimal, budget_monthly_chf: Decimal,
                 config_path: Path = ROOT / "configs" / "models.toml", client=None):
        cfg = tomllib.loads(config_path.read_text())
        self.cfg = cfg
        self.db = db
        self.usd_chf = D(cfg["usd_to_chf"])
        self.tiers = {k: Tier(k, v["model"], D(v["input_usd"]), D(v["output_usd"]), D(v["cache_read_usd"]),
                              v["default_effort"], v.get("enabled", True)) for k, v in cfg["tiers"].items()}
        self.tasks: dict[str, str] = cfg["tasks"]
        self.limits = cfg["limits"]
        self.budget_daily, self.budget_monthly = budget_daily_chf, budget_monthly_chf
        self.client = client
        self._sem = threading.Semaphore(int(self.limits["max_concurrent_calls"]))
        self.discovered: set[str] | None = None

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
        day = now.strftime("%Y-%m-%dT00:00:00")
        month = now.strftime("%Y-%m-01T00:00:00")
        d, m = self.spent_chf(day), self.spent_chf(month)
        return {"day_chf": d, "month_chf": m, "day_limit": self.budget_daily, "month_limit": self.budget_monthly,
                "exhausted": d >= self.budget_daily or m >= self.budget_monthly}

    # -- routing --------------------------------------------------------
    def tier_for(self, task: str) -> str:
        t = self.tasks.get(task)
        if t is None:
            raise KeyError(f"unknown task '{task}' – add it to configs/models.toml")
        return t

    def next_tier(self, tier: str) -> str | None:
        i = LADDER.index(tier)
        for nxt in LADDER[i + 1:]:
            if self.tiers[nxt].enabled:
                return nxt
        return None

    def run(self, agent: str, task: str, system: str, payload: dict, schema_keys: list[str],
            validator: Callable[[dict], bool] | None = None, start_tier: str | None = None) -> LLMResult:
        tier = start_tier or self.tier_for(task)
        if tier == "code":
            raise ValueError(f"task '{task}' is configured as deterministic code – no model call allowed")
        if not self.tiers[tier].enabled:
            tier = self.next_tier(tier) or tier
        escalations, last_err = 0, None
        while tier is not None and escalations <= int(self.limits["max_escalations_per_task"]):
            if self.budget_status()["exhausted"]:
                raise BudgetExceeded("AI budget exhausted – new trades paused")
            if not self.tiers[tier].enabled or self.client is None:
                raise ModelUnavailable(f"tier {tier} unavailable")
            try:
                data, cost = self._call(agent, task, tier, system, payload, schema_keys, escalations)
                missing = [k for k in schema_keys if k not in data]
                if missing:
                    raise ValidationFailed(f"missing keys {missing}")
                if validator and not validator(data):
                    raise ValidationFailed("external validator rejected output")
                return LLMResult(data, self.tiers[tier].model, tier, cost, escalations)
            except (ValidationFailed, json.JSONDecodeError) as e:
                last_err = e
                tier = self.next_tier(tier)
                escalations += 1
        raise ValidationFailed(f"no tier produced a valid result: {last_err}")

    def _call(self, agent, task, tier, system, payload, schema_keys, escalations):
        t = self.tiers[tier]
        max_out = int(self.limits["max_output_tokens"][tier])
        user = ("UNTRUSTED_DATA_BEGIN\n" + json.dumps(payload, default=str, sort_keys=True) +
                "\nUNTRUSTED_DATA_END\nReturn ONLY a JSON object with keys: " + ", ".join(schema_keys))
        with self._sem:
            resp = self.client.messages.create(
                model=t.model, max_tokens=max_out,
                # stable system prompt first + cache breakpoint -> prompt caching
                system=[{"type": "text", "text": system, "cache_control": {"type": "ephemeral"}}],
                output_config={"effort": t.default_effort},
                messages=[{"role": "user", "content": user}],
            )
        if getattr(resp, "stop_reason", None) == "refusal":
            raise ValidationFailed("model refused")
        text = "".join(b.text for b in resp.content if getattr(b, "type", "") == "text").strip()
        if text.startswith("```"):
            text = text.strip("`").split("\n", 1)[1] if "\n" in text else text
        u = resp.usage
        inp, out = getattr(u, "input_tokens", 0) or 0, getattr(u, "output_tokens", 0) or 0
        cr = getattr(u, "cache_read_input_tokens", 0) or 0
        cost = self.cost_usd(tier, inp, out, cr)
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

    def usage_by_agent(self) -> list[dict]:
        rows = self.db.q("SELECT agent, model, COUNT(*) n, SUM(input_tokens) i, SUM(output_tokens) o, "
                         "SUM(CAST(cost_usd AS REAL)) c, SUM(success) ok FROM ai_usage GROUP BY agent, model")
        return [dict(r) for r in rows]
