"""Champion-Challenger decision logic (fast, with crafted evaluations). The heavy real-pipeline
evaluation is exercised separately in ats.research.champion_challenger.real_evaluator."""
import math

from ats.research.champion_challenger import (ChampionChallenger, EvalResult, recommend)


def _r(name, passed, dsr, **m):
    return EvalResult.make(name, {"p": 1}, passed, dsr, m)


def test_failed_gates_never_promoted():
    cc = ChampionChallenger()
    d = cc.consider(_r("a", passed=False, dsr=0.99))
    assert d.action == "keep" and cc.champion is None


def test_first_passer_becomes_champion():
    cc = ChampionChallenger()
    d = cc.consider(_r("a", True, 0.95))
    assert d.action == "promote" and cc.champion.name == "a" and cc.previous is None


def test_challenger_must_beat_by_margin():
    cc = ChampionChallenger(promote_margin=0.02)
    cc.consider(_r("a", True, 0.90))
    keep = cc.consider(_r("b", True, 0.91))        # 0.91 !> 0.90 + 0.02
    assert keep.action == "keep" and cc.champion.name == "a"
    promote = cc.consider(_r("c", True, 0.95))     # 0.95 > 0.92
    assert promote.action == "promote" and cc.champion.name == "c" and cc.previous.name == "a"


def test_rollback_on_degradation():
    cc = ChampionChallenger(rollback_margin=0.05)
    cc.consider(_r("a", True, 0.90))
    cc.consider(_r("b", True, 0.95))               # champion b, previous a
    d = cc.rollback_if_degraded(_r("b", False, 0.0))   # b now fails gates
    assert d.action == "rollback" and cc.champion.name == "a"


def test_rollback_to_flat_without_previous():
    cc = ChampionChallenger()
    cc.consider(_r("a", True, 0.95))               # champion a, no previous
    d = cc.rollback_if_degraded(_r("a", True, 0.10))   # score collapsed
    assert d.action == "flat" and cc.champion is None


def test_no_rollback_when_stable_refreshes_score():
    cc = ChampionChallenger()
    cc.consider(_r("a", True, 0.90))
    assert cc.rollback_if_degraded(_r("a", True, 0.92)) is None
    assert cc.champion.score == 0.92               # refreshed


def test_select_none_pass_is_flat():
    cc = ChampionChallenger()
    d = cc.select([_r("a", False, 0.9), _r("b", False, 0.8)])
    assert d.action == "flat" and cc.champion is None


def test_select_picks_best_passer():
    cc = ChampionChallenger()
    cc.select([_r("a", True, 0.80), _r("b", True, 0.93), _r("c", False, 0.99)])
    assert cc.champion.name == "b"


def test_state_roundtrip():
    cc = ChampionChallenger()
    cc.consider(_r("a", True, 0.90))
    cc.consider(_r("b", True, 0.95))
    st = cc.state()
    cc2 = ChampionChallenger().load(st)
    assert cc2.champion.name == "b" and cc2.previous.name == "a"
    assert len(cc2.history) == len(cc.history)


def test_slow_drift_from_promotion_eventually_rolls_back():
    cc = ChampionChallenger(rollback_margin=0.05)
    cc.consider(_r("a", True, 0.90))
    cc.consider(_r("b", True, 0.95))               # champion b, baseline 0.95, previous a
    # each step stays under rollback_margin, but cumulatively falls from the 0.95 promotion score
    assert cc.rollback_if_degraded(_r("b", True, 0.93)) is None
    assert cc.rollback_if_degraded(_r("b", True, 0.91)) is None
    d = cc.rollback_if_degraded(_r("b", True, 0.89))   # 0.89 < 0.95 - 0.05
    assert d.action == "rollback" and cc.champion.name == "a"


def test_consider_rejects_passed_but_nonfinite_score():
    cc = ChampionChallenger()
    d = cc.consider(EvalResult("a", {}, True, float("inf"), {}))   # bypasses make()
    assert d.action == "keep" and cc.champion is None


def test_load_rejects_invalid_champion():
    cc = ChampionChallenger()
    cc.consider(_r("a", True, 0.90))
    st = cc.state()
    st["champion"]["passed"] = False               # tampered / stale state
    loaded = ChampionChallenger().load(st)
    assert loaded.champion is None and loaded.baseline_score is None


def test_recommend_with_fake_evaluator_stays_flat_when_nothing_passes():
    def fake_eval(df, name, params):
        return _r(name, passed=False, dsr=0.0)
    cc, results = recommend(None, {"x": {}, "y": {}}, evaluator=fake_eval)
    assert cc.champion is None and len(results) == 2
    assert cc.history[-1].action == "flat"
