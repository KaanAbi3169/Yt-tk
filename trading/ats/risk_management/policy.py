"""Risk policy loading and owner approval.

The policy file is the single source of truth for limits. Live trading requires an
owner approval record = HMAC-SHA256(OWNER_APPROVAL_KEY, sha256(policy bytes)).
Any edit to the policy invalidates the approval automatically, so the system can never
silently raise its own limits.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import tomllib
from dataclasses import dataclass
from decimal import Decimal
from pathlib import Path

from ats.core.money import D

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_POLICY = ROOT / "configs" / "risk_policy.toml"
DEFAULT_APPROVAL = ROOT / "configs" / "risk_policy.approval.json"


def _approval_path(p: Path | None) -> Path:
    """ATS_APPROVAL_FILE lets cloud operation keep the owner signature in the state branch."""
    if p is not None:
        return p
    env = os.environ.get("ATS_APPROVAL_FILE")
    return Path(env) if env else DEFAULT_APPROVAL

# Absolute ceilings compiled into code. Even an approved policy cannot exceed these.
HARD_CEILINGS = {
    "per_trade.max_risk_pct": Decimal("0.02"),
    "per_trade.max_position_pct": Decimal("0.25"),
    "loss_limits.max_daily_loss_pct": Decimal("0.05"),
    "loss_limits.max_drawdown_pct": Decimal("0.25"),
    "portfolio.max_gross_exposure_pct": Decimal("1.00"),
}


class PolicyError(Exception):
    pass


@dataclass(frozen=True)
class RiskPolicy:
    raw: dict
    sha256: str

    def get(self, dotted: str):
        node = self.raw
        for part in dotted.split("."):
            node = node[part]
        return node

    def dec(self, dotted: str) -> Decimal:
        return D(str(self.get(dotted)))

    @property
    def approved_symbols(self) -> list[str]:
        return list(self.get("markets.approved_symbols"))


def load_policy(path: Path = DEFAULT_POLICY) -> RiskPolicy:
    data = path.read_bytes()
    raw = tomllib.loads(data.decode())
    policy = RiskPolicy(raw=raw, sha256=hashlib.sha256(data).hexdigest())
    validate_policy(policy)
    return policy


def validate_policy(p: RiskPolicy) -> None:
    for key, ceiling in HARD_CEILINGS.items():
        if p.dec(key) > ceiling:
            raise PolicyError(f"{key}={p.dec(key)} exceeds hard ceiling {ceiling}")
    for flag in ("allow_leverage", "allow_short", "allow_derivatives", "allow_margin"):
        if p.get(f"instruments.{flag}") is not False:
            raise PolicyError(f"instruments.{flag} must be false (not supported by this build)")
    if "market" in p.get("instruments.allowed_order_types"):
        raise PolicyError("unbounded market orders are not allowed")
    if p.dec("capital.start_capital") > p.dec("capital.max_total_capital"):
        raise PolicyError("start_capital > max_total_capital")


def _sign(key: bytes, digest: str) -> str:
    return hmac.new(key, digest.encode(), hashlib.sha256).hexdigest()


def approve_policy(policy: RiskPolicy, owner: str, key: bytes,
                   approval_path: Path | None = None) -> dict:
    """Owner-only action (CLI). Writes an approval record bound to the exact policy bytes."""
    if len(key) < 16:
        raise PolicyError("OWNER_APPROVAL_KEY too short (min 16 bytes)")
    record = {"policy_sha256": policy.sha256, "approved_by": owner,
              "signature": _sign(key, policy.sha256)}
    approval_path = _approval_path(approval_path)
    approval_path.write_text(json.dumps(record, indent=2))
    return record


def is_policy_approved(policy: RiskPolicy, key: bytes | None = None,
                       approval_path: Path | None = None) -> tuple[bool, str]:
    key = key if key is not None else os.environ.get("OWNER_APPROVAL_KEY", "").encode()
    approval_path = _approval_path(approval_path)
    if not approval_path.exists():
        return False, "no approval record – policy is a PROPOSAL only"
    if not key:
        return False, "OWNER_APPROVAL_KEY not set – cannot verify approval"
    try:
        rec = json.loads(approval_path.read_text())
    except json.JSONDecodeError:
        return False, "approval record corrupt"
    if rec.get("policy_sha256") != policy.sha256:
        return False, "policy changed after approval – re-approval required"
    if not hmac.compare_digest(rec.get("signature", ""), _sign(key, policy.sha256)):
        return False, "approval signature invalid"
    return True, f"approved by {rec.get('approved_by')}"
