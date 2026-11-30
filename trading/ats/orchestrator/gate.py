"""Mandatory 17-step pre-trade security gate.

Every step is executed and logged; the first hard failure determines the outcome but the
remaining steps still run so the decision record shows the complete picture.
Outcomes: APPROVED | REJECTED | WAIT | NO_TRADE. The risk engine's veto cannot be overridden.
"""
from __future__ import annotations

import hashlib
import json
from dataclasses import asdict, dataclass, field
from datetime import datetime
from decimal import Decimal

import pandas as pd

from ats.agents.analysts import AdvocateResult, NewsAssessment
from ats.core.money import D
from ats.core.types import DataOrigin, Decision, Instrument, Quote, Signal
from ats.market_data.quality import QualityReport
from ats.risk_management.engine import AccountState, RiskVerdict


@dataclass
class Step:
    n: int
    name: str
    status: str      # PASS | FAIL | WAIT | INFO
    detail: str


@dataclass
class DecisionRecord:
    decision_id: str
    ts: str
    symbol: str
    strategy: str
    decision: Decision
    steps: list[Step] = field(default_factory=list)
    qty: str = "0"
    limit_price: str | None = None
    stop_loss: str | None = None
    expected_net_edge_bps: float = 0.0
    rationale: str = ""
    data_origin: str = DataOrigin.SIMULATED.value

    @property
    def reasons(self) -> list[str]:
        return [f"{s.n}.{s.name}: {s.detail}" for s in self.steps if s.status in ("FAIL", "WAIT")]

    def to_json(self) -> str:
        d = asdict(self)
        d["decision"] = self.decision.value
        return json.dumps(d, default=str)


def make_decision_id(symbol: str, strategy: str, bar_ts: datetime) -> str:
    """Deterministic: the same signal on the same bar always maps to the same decision id,
    so a crash/restart can never produce a second order for it."""
    return hashlib.sha256(f"{symbol}|{strategy}|{bar_ts.isoformat()}".encode()).hexdigest()[:20]


@dataclass
class GateInputs:
    sig: Signal
    inst: Instrument
    quote: Quote
    bars_quality: QualityReport
    quote_quality: QualityReport
    strategy_status: str
    strategy_stats: dict
    current_regime: str
    allowed_regimes: tuple
    cost_bps: Decimal
    loss_scenarios: dict
    alternatives_rank: int
    beats_no_trade: bool
    news: NewsAssessment
    advocate: AdvocateResult
    acct: AccountState
    risk: RiskVerdict
    broker_ok: bool
    within_trading_hours: bool
    mode_allows: bool
    live: bool
    news_unknown_policy: str = "allow_sim"


def run_gate(gi: GateInputs, now: datetime) -> DecisionRecord:
    s = gi.sig
    rec = DecisionRecord(make_decision_id(s.symbol, s.strategy, s.ts), now.isoformat(), s.symbol, s.strategy,
                         Decision.NO_TRADE, rationale=s.rationale, data_origin=gi.quote.origin.value)
    add = lambda n, name, st, d: rec.steps.append(Step(n, name, st, d))

    # 1 data freshness & quality
    dq_ok = gi.bars_quality.ok and gi.quote_quality.ok
    add(1, "data_quality", "PASS" if dq_ok else "FAIL",
        "ok" if dq_ok else "; ".join(gi.bars_quality.issues + gi.quote_quality.issues))
    # 2 signal validated (strategy passed objective gates)
    # PAPER_EXPERIMENT (owner override) is only valid with simulated/paper money
    allowed_status = ("LIVE",) if gi.live else ("PAPER", "LIVE", "PAPER_EXPERIMENT")
    add(2, "signal_validation", "PASS" if gi.strategy_status in allowed_status else "FAIL",
        f"strategy status {gi.strategy_status}; {s.rationale}")
    # 3 alternatives compared (ranking incl. NO_TRADE)
    add(3, "alternatives", "PASS" if gi.beats_no_trade else "FAIL",
        f"rank {gi.alternatives_rank}, beats NO_TRADE={gi.beats_no_trade}")
    # 4 strategy vs regime
    add(4, "regime_match", "PASS" if gi.current_regime in gi.allowed_regimes else "FAIL",
        f"regime {gi.current_regime} vs {gi.allowed_regimes}")
    # 5 expected profit after all costs
    edge = D(s.expected_return) * 10000 - gi.cost_bps
    rec.expected_net_edge_bps = float(edge)
    add(5, "net_edge", "PASS" if edge > 0 else "FAIL", f"{edge:.1f} bp after {gi.cost_bps:.1f} bp costs")
    # 6 loss scenarios
    worst = gi.loss_scenarios.get("gap_through_stop_chf", Decimal(0))
    add(6, "loss_scenarios", "PASS" if worst <= gi.acct.equity * Decimal("0.02") else "FAIL",
        ", ".join(f"{k}={v}" for k, v in gi.loss_scenarios.items()))
    # 7 + 8 + 9 + 11 + 13 + 15  -> deterministic risk engine (veto)
    for c in gi.risk.checks:
        num = {"reward_risk": 7, "expectancy_r": 7, "size_positive": 8, "spread": 9, "liquidity_adv": 9, "participation": 9,
               "gross_exposure": 11, "asset_class_exposure": 11, "correlated_exposure": 11,
               "cash_available": 13, "no_duplicate_order": 14}.get(c.name, 15)
        add(num, f"risk:{c.name}", "PASS" if c.passed else "FAIL", c.detail)
    # 10 news & event risk
    if gi.news.risk in ("high",) or gi.news.injection_flags:
        add(10, "news_event_risk", "FAIL", f"{gi.news.risk} {gi.news.note}")
    elif gi.news.risk == "elevated":
        add(10, "news_event_risk", "WAIT", gi.news.note)
    elif gi.news.risk == "unknown":
        sim_ok = ((gi.news_unknown_policy == "allow_sim" and gi.quote.origin == DataOrigin.SIMULATED)
                  or (gi.news_unknown_policy == "allow_paper" and not gi.live))
        add(10, "news_event_risk", "INFO" if sim_ok else "WAIT",
            gi.news.note + (" (tolerated: no real money at risk)" if sim_ok else " – unknown event risk"))
    else:
        add(10, "news_event_risk", "PASS", gi.news.note)
    # 12 independent counter-analysis
    adv_status = {"OK": "PASS", "WAIT": "WAIT", "REJECT": "FAIL"}[gi.advocate.verdict]
    adv_text = "; ".join(a.text for a in gi.advocate.arguments) or "no objections"
    if gi.advocate.llm_note:
        adv_text += f" | LLM: {gi.advocate.llm_note}"
    add(12, "devils_advocate", adv_status, adv_text)
    # 14 open orders / duplicates handled by risk:no_duplicate_order above
    # 16 broker status & execution conditions
    add(16, "broker_status", "PASS" if gi.broker_ok and gi.within_trading_hours and gi.mode_allows else "WAIT",
        f"broker_ok={gi.broker_ok} hours={gi.within_trading_hours} mode_allows={gi.mode_allows}")

    rec.steps.sort(key=lambda x: x.n)
    fails = [x for x in rec.steps if x.status == "FAIL"]
    waits = [x for x in rec.steps if x.status == "WAIT"]
    # 17 decision
    if not gi.beats_no_trade:
        rec.decision = Decision.NO_TRADE
    elif fails:
        rec.decision = Decision.REJECTED
    elif waits:
        rec.decision = Decision.WAIT
    else:
        rec.decision = Decision.APPROVED
        rec.qty = str(gi.risk.qty)
        rec.stop_loss = str(s.stop_loss)
    rec.steps.append(Step(17, "final_decision", rec.decision.value, f"{len(fails)} fail, {len(waits)} wait"))
    return rec


def gate_summary(df_steps: list[Step]) -> pd.DataFrame:
    return pd.DataFrame([asdict(s) for s in df_steps])
