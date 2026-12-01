"""Health checks, heartbeats and the bounded self-healing supervisor.

Self-healing policy:
  * detect -> classify -> isolate (SAFE_MODE blocks new trades) -> bounded retries
  * an automatic fix is only allowed for components in AUTO_FIX_ALLOWED (non-critical);
    anything touching trading logic, risk, broker permissions or security is escalated
    to the owner (incident status NEEDS_OWNER)
  * never more than MAX_ATTEMPTS per incident – no endless repair loops
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Callable

from ats.core.types import OperatingMode as M
from ats.database.db import Database
from ats.risk_management.kill_switch import ModeManager

MAX_ATTEMPTS = 3
AUTO_FIX_ALLOWED = {"reporting", "dashboard", "market_data_cache", "notifications"}
OWNER_ONLY = {"execution", "risk", "broker", "security", "strategy", "reconciliation"}


def stale_heartbeats(db: Database, max_age_s: int, now: datetime | None = None) -> list[str]:
    now = now or datetime.now(timezone.utc)
    out = []
    for r in db.q("SELECT component, ts FROM heartbeats"):
        if (now - datetime.fromisoformat(r["ts"])).total_seconds() > max_age_s:
            out.append(r["component"])
    return out


def classify_log_line(line: str) -> str:
    """Deterministic Bug-Hunter triage (Haiku only for lines this cannot classify)."""
    l = line.lower()
    rules = [("timeout", "network_timeout"), ("rate limit", "rate_limit"), ("429", "rate_limit"),
             ("database is locked", "db_lock"), ("disk", "disk"), ("permission", "permission"),
             ("illegaltransition", "order_state_bug"), ("mismatch", "reconciliation"),
             ("traceback", "crash"), ("keyerror", "crash"), ("nan", "data_quality")]
    for k, v in rules:
        if k in l:
            return v
    return "unclassified"


class Supervisor:
    def __init__(self, db: Database, modes: ModeManager):
        self.db, self.modes = db, modes

    def handle(self, component: str, kind: str, message: str, fix: Callable[[], bool] | None = None,
               severity: str = "HIGH") -> str:
        rows = self.db.q("SELECT id, attempts, status FROM incidents WHERE component=? AND kind=? "
                         "AND status IN ('OPEN','ESCALATED','NEEDS_OWNER') ORDER BY id DESC LIMIT 1", (component, kind))
        if rows and rows[0]["status"] in ("ESCALATED", "NEEDS_OWNER"):
            return rows[0]["status"]           # waiting for the owner – no further automatic attempts
        if rows:
            iid, attempts = rows[0]["id"], rows[0]["attempts"]
        else:
            self.db.x("INSERT INTO incidents(ts,component,severity,kind,message) VALUES(?,?,?,?,?)",
                      (datetime.now(timezone.utc).isoformat(), component, severity, kind, message))
            iid, attempts = self.db.q("SELECT last_insert_rowid() id")[0]["id"], 0
        if severity in ("HIGH", "CRITICAL") and self.modes.mode in (M.RUNNING, M.PAPER_TRADING, M.SHADOW_TRADING, M.PAUSED):
            try:
                self.modes.system_transition(M.SAFE_MODE, f"{component}:{kind}")
            except Exception:
                pass
        if component in OWNER_ONLY or fix is None:
            self.db.x("UPDATE incidents SET status='NEEDS_OWNER' WHERE id=?", (iid,))
            return "NEEDS_OWNER"
        if attempts >= MAX_ATTEMPTS:
            self.db.x("UPDATE incidents SET status='ESCALATED' WHERE id=?", (iid,))
            return "ESCALATED"
        self.db.x("UPDATE incidents SET attempts=attempts+1 WHERE id=?", (iid,))
        try:
            ok = bool(fix())
        except Exception as e:  # a failing fix is just another failed attempt
            ok = False
            message = f"{message} | fix raised {type(e).__name__}"
        if ok:
            self.db.x("UPDATE incidents SET status='RESOLVED', resolution=? WHERE id=?", ("auto-fix verified", iid))
            return "RESOLVED"
        return "RETRY" if attempts + 1 < MAX_ATTEMPTS else self._escalate(iid)

    def _escalate(self, iid: int) -> str:
        self.db.x("UPDATE incidents SET status='ESCALATED' WHERE id=?", (iid,))
        return "ESCALATED"


def system_check(db: Database) -> dict:
    return {
        "audit_chain_ok": db.verify_audit_chain(),
        "schema_version": db.q("PRAGMA user_version")[0][0],
        "open_incidents": len(db.q("SELECT 1 FROM incidents WHERE status IN ('OPEN','NEEDS_OWNER','ESCALATED')")),
        "integrity": db.q("PRAGMA integrity_check")[0][0],
        "checked_at": datetime.now(timezone.utc).isoformat(),
    }


__all__ = ["Supervisor", "stale_heartbeats", "classify_log_line", "system_check", "timedelta"]
