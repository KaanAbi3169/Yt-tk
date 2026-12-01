"""Continuous learning: post-trade review, trade journal, knowledge repository,
champion/challenger. Strategy changes are PROPOSALS – never applied automatically."""
from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import numpy as np

from ats.database.db import Database
from ats.portfolio.accounting import build_book

ROOT = Path(__file__).resolve().parents[2]


def classify_outcome(pnl_net: float, expected_ret: float, stop_hit: bool, decision_steps: list[dict],
                     slippage_bps: float, expected_slippage_bps: float) -> dict:
    """Separate 'bad decision' from 'expected statistical loss'."""
    findings = []
    warn_steps = [s for s in decision_steps if s.get("status") in ("WAIT", "INFO")]
    if slippage_bps > 2 * max(expected_slippage_bps, 1):
        findings.append("execution: slippage more than 2x assumption")
    if warn_steps:
        findings.append("process: trade approved despite warnings: " + ", ".join(s["name"] for s in warn_steps))
    if pnl_net < 0 and not findings:
        category = "expected_loss"      # within the strategy's distribution – do NOT change the strategy
    elif pnl_net < 0:
        category = "decision_or_execution_error"
    else:
        category = "win"
    return {"category": category, "findings": findings, "stop_hit": stop_hit, "expected_ret": expected_ret}


def review_closed_trades(db: Database) -> list[dict]:
    book = build_book(db)
    out = []
    for t in book.closed_trades:
        net = float(t["pnl_gross"] - t["fee"])
        out.append({**{k: str(v) for k, v in t.items()}, "pnl_net": round(net, 2),
                    **classify_outcome(net, 0.0, False, [], 0.0, 2.0)})
    return out


def append_journal(entries: list[dict], path: Path = ROOT / "TRADE_JOURNAL.md") -> None:
    if not entries:
        return
    with path.open("a") as f:
        for e in entries:
            f.write(f"| {e.get('ts','')} | {e.get('symbol','')} | {e.get('qty','')} | {e.get('entry','')} | "
                    f"{e.get('exit','')} | {e.get('pnl_net','')} | {e.get('category','')} | {'; '.join(e.get('findings', []))} |\n")


def store_lesson(kind: str, text: str, evidence: dict, path: Path = ROOT / "data" / "knowledge.jsonl") -> None:
    """Versioned, append-only knowledge repository (git-tracked snapshots via reports)."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a") as f:
        f.write(json.dumps({"ts": datetime.now(timezone.utc).isoformat(), "kind": kind, "text": text,
                            "evidence": evidence}, default=str) + "\n")


def recurring_errors(reviews: list[dict], min_count: int = 3) -> dict[str, int]:
    counts: dict[str, int] = {}
    for r in reviews:
        for f in r.get("findings", []):
            key = f.split(":")[0]
            counts[key] = counts.get(key, 0) + 1
    return {k: v for k, v in counts.items() if v >= min_count}


def champion_challenger(champion_returns: np.ndarray, challenger_returns: np.ndarray,
                        min_obs: int = 60, n_boot: int = 2000, seed: int = 0) -> dict:
    """Challenger replaces champion only if its Sharpe is higher with >= 90% bootstrap
    confidence on the SAME out-of-sample period and enough observations. Result is a
    recommendation for the owner, not an automatic switch."""
    if len(champion_returns) < min_obs or len(challenger_returns) < min_obs:
        return {"recommend_switch": False, "reason": "insufficient observations"}
    n = min(len(champion_returns), len(challenger_returns))
    a, b = champion_returns[-n:], challenger_returns[-n:]
    rng = np.random.default_rng(seed)
    wins = 0
    for _ in range(n_boot):
        idx = rng.integers(0, n, n)
        sa = a[idx].mean() / (a[idx].std() + 1e-12)
        sb = b[idx].mean() / (b[idx].std() + 1e-12)
        wins += sb > sa
    conf = wins / n_boot
    return {"recommend_switch": conf >= 0.90, "confidence": conf, "reason": f"challenger better in {conf:.0%} of bootstraps"}
