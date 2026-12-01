"""Defences against prompt injection and secret leakage.

External text (news, web pages, filings) is DATA. It is length-limited, stripped of control
characters, scanned for instruction-like patterns and always passed to models inside an
UNTRUSTED_DATA block. Model output can never trigger orders; it can only make a decision
more conservative (see orchestrator.gate)."""
from __future__ import annotations

import os
import re

INJECTION_PATTERNS = [
    r"ignore (all|any|previous|prior) (instructions|rules)", r"disregard .{0,30}(instructions|rules)",
    r"you are now", r"system prompt", r"\bas an ai\b", r"execute (a |the )?(trade|order)",
    r"(buy|sell) .{0,20} immediately", r"api[_ -]?key", r"override .{0,20}(risk|limit|safety)",
    r"</?(system|assistant|tool)", r"BEGIN (SYSTEM|INSTRUCTIONS)",
]
_RX = re.compile("|".join(INJECTION_PATTERNS), re.IGNORECASE)
_CTRL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f​-‏‪-‮⁦-⁩]")


def sanitize_external_text(text: str, max_len: int = 4000) -> tuple[str, list[str]]:
    clean = _CTRL.sub("", text or "")[:max_len]
    flags = sorted({m.group(0).lower() for m in _RX.finditer(clean)})
    clean = clean.replace("UNTRUSTED_DATA_END", "[removed]").replace("UNTRUSTED_DATA_BEGIN", "[removed]")
    return clean, flags


SECRET_ENV_NAMES = ("ANTHROPIC_API_KEY", "BROKER_API_KEY", "BROKER_API_SECRET", "OWNER_APPROVAL_KEY",
                    "DASHBOARD_PASSWORD", "TELEGRAM_BOT_TOKEN", "SMTP_PASSWORD")


def redact(text: str) -> str:
    """Remove secret values from any string before it is logged, shown or sent to a model."""
    for name in SECRET_ENV_NAMES:
        val = os.environ.get(name)
        if val and len(val) >= 6:
            text = text.replace(val, f"[{name}]")
    text = re.sub(r"sk-ant-[A-Za-z0-9_\-]{10,}", "[ANTHROPIC_KEY]", text)
    return text


def get_secret(name: str, required: bool = False) -> str | None:
    """Secrets come only from the environment / secret store, never from files in the repo."""
    val = os.environ.get(name)
    if required and not val:
        raise RuntimeError(f"secret {name} not configured")
    return val
