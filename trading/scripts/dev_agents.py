"""Event-driven development/analysis agents via the Claude Agent SDK.

The trading service itself NEVER depends on this script. It is invoked on events
(open incident, nightly QA, weekly research) by a scheduler (cron / GitHub Actions).
Subagents are loaded from .claude/agents/ (setting_sources=["project"]), permissions from
.claude/settings.json (risk policy, approvals and live mode are denied).

Usage:
  python scripts/dev_agents.py incident        # Bug Hunter -> Self-Healing Developer -> QA
  python scripts/dev_agents.py qa              # independent QA of the last commit
  python scripts/dev_agents.py security        # Security Guardian review
Requires ANTHROPIC_API_KEY (or another supported credential) in the environment.
"""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

from claude_agent_sdk import AssistantMessage, ClaudeAgentOptions, ResultMessage, TextBlock, query

ROOT = Path(__file__).resolve().parents[1]

PROMPTS = {
    "incident": ("Lies offene Incidents (python3 -m ats.cli status). Lass den bug-hunter jeden Incident "
                 "klassifizieren und mit einem Test reproduzieren. Bei reproduzierbaren, NICHT-kritischen Fehlern "
                 "lässt du den self-healing-developer einen Fix samt Test schreiben (max. 3 Versuche) und den "
                 "independent-qa prüfen. Kritische Komponenten (Risiko, Ausführung, Broker, Sicherheit, Strategie): "
                 "nur Bericht für den Eigentümer. Ergebnis als JSON."),
    "qa": "Lass den independent-qa den letzten Commit prüfen (git diff HEAD~1) und die volle Testsuite ausführen. Ergebnis als JSON.",
    "security": "Lass den security-guardian das Repository prüfen (Secrets, Rechte, Injection-Schutz, Abhängigkeiten). Ergebnis als JSON.",
    "research": ("Lass den quant-strategy-research eine neue, kausale Strategie-Hypothese als Challenger vorschlagen "
                 "und den backtesting-simulation sie mit `python3 -m ats.cli validate --strategy <name>` prüfen. "
                 "Keine Aktivierung – nur Bericht."),
}

# hard budgets per run (USD) – the SDK stops the run when exceeded
BUDGET = {"incident": 2.0, "qa": 1.0, "security": 2.0, "research": 3.0}


async def main(kind: str) -> int:
    opts = ClaudeAgentOptions(
        cwd=str(ROOT),
        setting_sources=["project"],          # loads .claude/agents + .claude/settings.json
        model="claude-sonnet-5-5",            # master orchestrator default
        permission_mode="default",
        max_turns=40,
        max_budget_usd=BUDGET[kind],
        disallowed_tools=["WebSearch"] if kind != "research" else [],
    )
    async for msg in query(prompt=PROMPTS[kind], options=opts):
        if isinstance(msg, AssistantMessage):
            for b in msg.content:
                if isinstance(b, TextBlock):
                    print(b.text)
        elif isinstance(msg, ResultMessage):
            print(f"\n[done] cost_usd={getattr(msg, 'total_cost_usd', None)} turns={getattr(msg, 'num_turns', None)}")
            return 0 if not getattr(msg, "is_error", False) else 1
    return 1


if __name__ == "__main__":
    k = sys.argv[1] if len(sys.argv) > 1 else "qa"
    if k not in PROMPTS:
        sys.exit(f"unknown task {k}; choose {list(PROMPTS)}")
    sys.exit(asyncio.run(main(k)))
