"""Champion-Challenger selection with automatic rollback (PROPOSAL / research — not wired).

The self-improvement loop (expansion §7): a new strategy ("challenger") is only ever adopted over the
current best ("champion") when it (a) passes the SAME promotion gates as production and (b) beats the
champion on a robust, multiple-testing-aware score by a margin. If it later degrades, it is rolled
back to the previous champion automatically.

Hard safety rules (mirroring the rest of the system):
  * A challenger that does NOT pass the gates is NEVER promoted — no exception, no margin override.
  * This module only produces a RECOMMENDATION (promote / keep / rollback) and a decision log. It does
    NOT write to the DB strategy_registry, configs or ats/strategies/, and wires nothing into live or
    paper. Moving a champion into production stays an owner-approved step.
  * Score is the Deflated-Sharpe probability (accounts for how many variants were tried); a strategy
    that fails the gates scores -inf and can never be champion. Beating a weak baseline is not enough.

With today's data/costs no candidate passes the gates, so the honest result is: champion stays None
and the recommendation is to stay flat (do not trade) — which is the correct outcome.
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field
from datetime import datetime, timezone


@dataclass
class EvalResult:
    """One strategy's out-of-sample evaluation by the real pipeline."""
    name: str
    params: dict
    passed: bool                       # did it pass ALL promotion gates?
    score: float                       # robust rank metric (deflated-sharpe prob); -inf if not passed
    metrics: dict = field(default_factory=dict)

    @staticmethod
    def make(name: str, params: dict, passed: bool, dsr: float, metrics: dict | None = None) -> "EvalResult":
        return EvalResult(name, dict(params), bool(passed),
                          float(dsr) if passed else float("-inf"), metrics or {})


@dataclass
class Decision:
    action: str                        # "promote" | "keep" | "rollback" | "flat"
    reason: str
    champion: str | None
    challenger: str | None = None
    ts: str = ""


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def real_evaluator(df, name: str, params: dict, cfg=None) -> EvalResult:
    """Evaluate a candidate with the REAL validation pipeline and production costs. Registers the
    research candidates in-process (no production change)."""
    from ats.research.validate_candidates import register_candidates, _bt
    from ats.backtesting.validation import validate_strategy
    register_candidates()
    grid = {k: [v] for k, v in params.items()}
    rep = validate_strategy(df, name, grid, cfg or _bt(), total_variants_tested=1,
                            train_bars=730, test_bars=365)
    m = rep.details["oos_metrics"]
    dsr = float(rep.details["deflated_sharpe_prob"])
    return EvalResult.make(name, params, rep.passed, dsr,
                           {"sharpe": m["sharpe"], "dsr": dsr, "trades": m["trades"],
                            "profit_factor": m["profit_factor"], "max_drawdown": m["max_drawdown"],
                            "failed_gates": [k for k, v in rep.gates.items() if not v]})


class ChampionChallenger:
    """Holds the current champion and decides on challengers. State is in-memory; a caller may persist
    `state()` / restore with `load()` (plain dict, e.g. to JSON) — never into protected areas."""

    def __init__(self, promote_margin: float = 0.02, rollback_margin: float = 0.05):
        # a challenger must beat the champion's score by at least promote_margin (noise guard);
        # a sitting champion that drops by more than rollback_margin (or fails gates) is rolled back.
        self.promote_margin = promote_margin
        self.rollback_margin = rollback_margin
        self.champion: EvalResult | None = None
        self.previous: EvalResult | None = None     # the champion to roll back to
        self.baseline_score: float | None = None    # champion's score AT PROMOTION (fixed reference
        self.history: list[Decision] = []            # so slow drift is measured from promotion, not last)

    def _name(self) -> str | None:
        return self.champion.name if self.champion else None

    def _log(self, d: Decision) -> Decision:
        self.history.append(d)
        return d

    def consider(self, challenger: EvalResult) -> Decision:
        """Decide whether `challenger` replaces the current champion."""
        if not challenger.passed or not math.isfinite(challenger.score):
            # defence in depth: a failed gate OR a non-finite score can never be promoted
            return self._log(Decision("keep", "challenger failed the gates / has no finite score – never promoted",
                                       self._name(), challenger.name, _now()))
        if self.champion is None:
            self.previous, self.champion, self.baseline_score = None, challenger, challenger.score
            return self._log(Decision("promote", "first strategy to pass the gates becomes champion",
                                       challenger.name, challenger.name, _now()))
        if challenger.name == self.champion.name:
            return self._log(Decision("keep", "re-evaluation of the current champion (no challenger)",
                                       self._name(), challenger.name, _now()))
        if challenger.score > self.champion.score + self.promote_margin:
            old = self.champion
            self.previous, self.champion, self.baseline_score = old, challenger, challenger.score
            return self._log(Decision(
                "promote", f"challenger beats champion by margin "
                           f"({challenger.score:.3f} > {old.score:.3f} + {self.promote_margin})",
                challenger.name, challenger.name, _now()))
        return self._log(Decision("keep", "challenger does not beat the champion by the required margin",
                                   self._name(), challenger.name, _now()))

    def rollback_if_degraded(self, recent: EvalResult) -> Decision | None:
        """Given a fresh re-evaluation of the CURRENT champion on a newer window, roll back to the
        previous champion if it has degraded. Degradation is measured against `baseline_score`, the
        score AT PROMOTION — so a slow drift that each step stays under rollback_margin but cumulatively
        falls far is still caught. Returns None when there is nothing to do.
        Note: the predecessor it rolls back to keeps its last recorded score (it is not re-validated
        here, since this method has no data); there is no multi-stage rollback. This is advisory only."""
        if self.champion is None or recent.name != self.champion.name:
            return None
        base = self.baseline_score if self.baseline_score is not None else self.champion.score
        degraded = (not recent.passed) or (not math.isfinite(recent.score)) or \
            (recent.score < base - self.rollback_margin)
        if not degraded:
            self.champion = recent           # refresh metrics/score; baseline stays at promotion
            return None
        if self.previous is not None:
            back = self.previous
            self.champion, self.previous, self.baseline_score = back, None, back.score
            return self._log(Decision("rollback", "champion degraded vs its promotion score – reverted "
                                       "to the previous champion", back.name, recent.name, _now()))
        self.champion, self.baseline_score = None, None
        return self._log(Decision("flat", "champion degraded and no prior champion – stay flat (no trading)",
                                   None, recent.name, _now()))

    def select(self, results: list[EvalResult]) -> Decision:
        """Pick the best passing candidate from a batch as champion. If none passes, stay flat."""
        passers = [r for r in results if r.passed]
        if not passers:
            return self._log(Decision("flat", "no candidate passes the gates – stay flat (no trading)",
                                       None, None, _now()))
        best = max(passers, key=lambda r: r.score)
        return self.consider(best)

    def state(self) -> dict:
        enc = lambda r: None if r is None else {"name": r.name, "params": r.params,
                                                "passed": r.passed,
                                                "score": (None if r.score == float("-inf") else r.score),
                                                "metrics": r.metrics}
        return {"champion": enc(self.champion), "previous": enc(self.previous),
                "baseline_score": self.baseline_score,
                "promote_margin": self.promote_margin, "rollback_margin": self.rollback_margin,
                "history": [vars(d) for d in self.history]}

    def load(self, st: dict) -> "ChampionChallenger":
        dec = lambda e: None if e is None else EvalResult(
            e["name"], e.get("params", {}), e["passed"],
            float("-inf") if e.get("score") is None else float(e["score"]), e.get("metrics", {}))
        valid = lambda r: r if (r is not None and r.passed and math.isfinite(r.score)) else None
        # a persisted champion that doesn't pass the gates (or has no finite score) is never trusted
        self.champion = valid(dec(st.get("champion")))
        self.previous = valid(dec(st.get("previous")))
        self.baseline_score = st.get("baseline_score") if self.champion is not None else None
        self.promote_margin = st.get("promote_margin", self.promote_margin)
        self.rollback_margin = st.get("rollback_margin", self.rollback_margin)
        self.history = [Decision(**d) for d in st.get("history", [])]
        return self


def recommend(df, candidates: dict[str, dict], *, evaluator=real_evaluator,
              cc: ChampionChallenger | None = None) -> tuple[ChampionChallenger, list[EvalResult]]:
    """Evaluate every candidate on `df` and let the champion-challenger pick. Returns the engine (with
    its champion + decision log) and the per-candidate results. A RECOMMENDATION only — promotion into
    production remains owner-approved."""
    cc = cc or ChampionChallenger()
    results = [evaluator(df, name, params) for name, params in candidates.items()]
    cc.select(results)
    return cc, results
