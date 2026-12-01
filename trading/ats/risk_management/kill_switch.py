"""Operating-mode state machine and independent kill switch.

The kill switch has two independent triggers:
  1. a file `KILL` in the data directory (works even if the DB or the app logic is broken),
  2. the persisted mode EMERGENCY_STOP in the database.
Neither depends on any AI model. EMERGENCY_STOP can only be cleared by the owner.
"""
from __future__ import annotations

from pathlib import Path

from ats.core.types import OperatingMode as M
from ats.database.db import Database

# Which transitions the *system* may perform on its own (always towards more safety).
_SAFER = {
    M.RUNNING: {M.PAUSED, M.SAFE_MODE, M.EMERGENCY_STOP, M.PAPER_TRADING, M.SHADOW_TRADING},
    M.PAPER_TRADING: {M.PAUSED, M.SAFE_MODE, M.EMERGENCY_STOP, M.SHADOW_TRADING},
    M.SHADOW_TRADING: {M.PAUSED, M.SAFE_MODE, M.EMERGENCY_STOP},
    M.PAUSED: {M.SAFE_MODE, M.EMERGENCY_STOP},
    M.SAFE_MODE: {M.EMERGENCY_STOP},
    M.EMERGENCY_STOP: set(),
}

NEW_POSITIONS_ALLOWED = {M.RUNNING, M.PAPER_TRADING}


class ModeError(Exception):
    pass


class ModeManager:
    def __init__(self, db: Database, data_dir: Path):
        self.db = db
        self.kill_file = Path(data_dir) / "KILL"

    @property
    def mode(self) -> M:
        if self.kill_file.exists():
            return M.EMERGENCY_STOP
        return M(self.db.get_state("mode", M.SHADOW_TRADING.value))

    def can_open_positions(self) -> bool:
        return self.mode in NEW_POSITIONS_ALLOWED

    def system_transition(self, target: M, reason: str) -> M:
        """Automatic transitions – only allowed towards safer states."""
        cur = self.mode
        if target == cur:
            return cur
        if target not in _SAFER[cur]:
            raise ModeError(f"system may not move {cur.value} -> {target.value}")
        self.db.set_state("mode", target.value)
        self.db.audit("system", "mode_change", {"from": cur.value, "to": target.value, "reason": reason})
        return target

    def emergency_stop(self, reason: str, actor: str = "system") -> None:
        self.kill_file.parent.mkdir(parents=True, exist_ok=True)
        self.kill_file.write_text(reason)
        self.db.set_state("mode", M.EMERGENCY_STOP.value)
        self.db.audit(actor, "EMERGENCY_STOP", {"reason": reason})

    def owner_set_mode(self, target: M, owner_verified: bool, policy_approved: bool, reason: str) -> M:
        """Owner-initiated transition (dashboard/CLI with authentication)."""
        if not owner_verified:
            raise ModeError("owner authentication required")
        if target == M.RUNNING and not policy_approved:
            raise ModeError("RUNNING (live) requires an owner-approved risk policy")
        if self.mode == M.EMERGENCY_STOP and self.kill_file.exists():
            self.kill_file.unlink()
        cur = self.db.get_state("mode", M.SHADOW_TRADING.value)
        self.db.set_state("mode", target.value)
        self.db.audit("owner", "mode_change", {"from": cur, "to": target.value, "reason": reason})
        return target
