"""Forecast calibration: measure how accurate past probabilistic forecasts actually were, and learn a
recalibration map — all on real history, look-ahead safe. Nothing here treats a forecast as certain.

Definitions:
  * Brier score (multiclass): mean over samples of sum_k (p_k - y_k)^2, range [0, 2]; lower is better.
    A 3-way uninformed forecast (1/3 each) scores ~0.67; always-correct scores 0.
  * Reliability / ECE: bucket forecasts by predicted probability and compare the mean predicted
    probability in each bucket with the observed frequency; the gap, weighted by bucket size, is the
    Expected Calibration Error.
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field

import numpy as np
import pandas as pd

from ats.forecasting.scenarios import Forecaster, SCENARIOS


def classify_return(horizon_return: float, band: float) -> str:
    """The scenario a realised horizon log-return falls into, using the forecast's own band."""
    if horizon_return > band:
        return "bull"
    if horizon_return < -band:
        return "bear"
    return "side"


def brier_score(pred_probs: list[dict], realized: list[str]) -> float:
    """Multiclass Brier score over the SCENARIOS classes."""
    if not pred_probs:
        return float("nan")
    total = 0.0
    for p, y in zip(pred_probs, realized):
        total += sum((float(p.get(c, 0.0)) - (1.0 if c == y else 0.0)) ** 2 for c in SCENARIOS)
    return total / len(pred_probs)


def reliability_table(pred_probs: list[dict], realized: list[str], cls: str,
                      bins: int = 10) -> list[dict]:
    """Per-bucket predicted-vs-observed for one class (reliability diagram data)."""
    if not pred_probs:
        return []
    p = np.array([float(pp.get(cls, 0.0)) for pp in pred_probs])
    y = np.array([1.0 if r == cls else 0.0 for r in realized])
    edges = np.linspace(0.0, 1.0, bins + 1)
    out = []
    for lo, hi in zip(edges[:-1], edges[1:]):
        m = (p >= lo) & (p < hi if hi < 1.0 else p <= hi)
        if not m.any():
            continue
        out.append({"bin_lo": float(lo), "bin_hi": float(hi), "mean_pred": float(p[m].mean()),
                    "obs_freq": float(y[m].mean()), "count": int(m.sum())})
    return out


def expected_calibration_error(pred_probs: list[dict], realized: list[str], cls: str,
                               bins: int = 10) -> float:
    tbl = reliability_table(pred_probs, realized, cls, bins)
    n = sum(b["count"] for b in tbl) or 1
    return float(sum(b["count"] / n * abs(b["mean_pred"] - b["obs_freq"]) for b in tbl))


def climatology_brier(base_rates: dict) -> float:
    """Brier of the trivial 'climatology' forecast that always predicts the observed base rates.
    Equals sum_k p_k*(1-p_k). This is the real bar to beat — beating the flat 1/3 forecast is not
    skill, because an unbalanced market (lots of 'sideways') makes 1/3 easy to beat with no insight."""
    return float(sum(p * (1.0 - p) for p in base_rates.values()))


@dataclass
class CalibrationResult:
    n: int
    brier: float
    hit_rate: float                       # fraction where the most likely scenario was the realised one
    base_rates: dict                      # observed frequency of each scenario
    mean_pred: dict                       # mean predicted probability per scenario
    ece: dict                             # expected calibration error per scenario
    reliability: dict                     # per-scenario reliability tables
    uninformed_brier: float = 2.0 / 3.0   # weak reference: a flat 1/3-each forecast
    climo_brier: float = float("nan")     # strong reference: always predict the base rates
    skill: float = float("nan")           # Brier Skill Score vs climatology: 1 - brier/climo_brier

    def summary(self) -> dict:
        return {"n": self.n, "brier": round(self.brier, 4),
                "uninformed_brier": round(self.uninformed_brier, 4),
                "beats_uninformed": self.brier < self.uninformed_brier,
                "climo_brier": round(self.climo_brier, 4),
                "skill_vs_climo": round(self.skill, 4),
                # real test: only a POSITIVE skill score beats the trivial base-rate model
                "beats_climatology": bool(self.brier < self.climo_brier),
                "hit_rate": round(self.hit_rate, 4),
                "base_rates": {k: round(v, 4) for k, v in self.base_rates.items()},
                "mean_pred": {k: round(v, 4) for k, v in self.mean_pred.items()},
                "ece": {k: round(v, 4) for k, v in self.ece.items()}}


def walk_forward_pairs(df: pd.DataFrame, horizon_bars: int, forecaster: Forecaster, *,
                       start: int | None = None, step: int = 1) -> tuple[list[dict], list[str]]:
    """Shared walk: at each as-of bar i, forecast from df[:i+1] (look-ahead safe) and classify the
    realised return from i to i+horizon_bars (strictly future bars). Returns (predictions, realised)."""
    close = df["Close"] if "Close" in df.columns else df["close"]
    logc = np.log(close.to_numpy(dtype=float))
    n = len(logc)
    start = start if start is not None else max(forecaster.lookback // 4, horizon_bars + 5)
    preds: list[dict] = []
    realized: list[str] = []
    for i in range(start, n - horizon_bars, max(1, step)):
        fc = forecaster.forecast(df.iloc[:i + 1], horizon_bars)
        if fc is None:
            continue
        band = forecaster.band_k * fc.exp_vol
        preds.append({s.name: s.probability for s in fc.scenarios})
        realized.append(classify_return(float(logc[i + horizon_bars] - logc[i]), band))
    return preds, realized


def evaluate_walk_forward(df: pd.DataFrame, horizon_bars: int, forecaster: Forecaster, *,
                          start: int | None = None, step: int = 1,
                          bins: int = 10) -> CalibrationResult | None:
    """Walk the history and score forecasts against realised outcomes. Returns None if too few samples.
    The headline test is `skill` / `beats_climatology`: a POSITIVE Brier Skill Score vs the base-rate
    (climatology) model. Beating the flat 1/3 model is NOT skill on an unbalanced market."""
    preds, realized = walk_forward_pairs(df, horizon_bars, forecaster, start=start, step=step)
    if len(preds) < 20:
        return None
    base = {c: float(np.mean([1.0 if r == c else 0.0 for r in realized])) for c in SCENARIOS}
    meanp = {c: float(np.mean([p.get(c, 0.0) for p in preds])) for c in SCENARIOS}
    hits = np.mean([1.0 if max(p, key=p.get) == y else 0.0 for p, y in zip(preds, realized)])
    brier = brier_score(preds, realized)
    climo = climatology_brier(base)
    skill = 1.0 - brier / climo if climo > 0 else float("nan")
    return CalibrationResult(
        n=len(preds), brier=brier, hit_rate=float(hits), base_rates=base, mean_pred=meanp,
        ece={c: expected_calibration_error(preds, realized, c, bins) for c in SCENARIOS},
        reliability={c: reliability_table(preds, realized, c, bins) for c in SCENARIOS},
        climo_brier=climo, skill=skill)


@dataclass
class Recalibrator:
    """Maps a raw scenario probability to the frequency actually observed at that probability level
    (per class, binned). Fit on walk-forward (pred, realised) pairs; applied to future raw probabilities.
    Identity where a bin has too little data, so it never invents confidence it has not earned."""
    bins: int = 10
    min_bin: int = 20
    _maps: dict = field(default_factory=dict)   # class -> list of (lo, hi, observed_freq)

    def fit(self, pred_probs: list[dict], realized: list[str]) -> "Recalibrator":
        self._maps = {}
        for c in SCENARIOS:
            tbl = reliability_table(pred_probs, realized, c, self.bins)
            self._maps[c] = [(b["bin_lo"], b["bin_hi"], b["obs_freq"]) for b in tbl
                             if b["count"] >= self.min_bin]
        return self

    def fit_walk_forward(self, df: pd.DataFrame, horizon_bars: int, forecaster: Forecaster,
                         **kw) -> "Recalibrator":
        """Fit from a walk over `df`. IMPORTANT: to avoid in-sample optimism, fit on an EARLIER slice
        of history and evaluate/apply on a LATER one — never fit and judge on the same bars."""
        preds, realized = walk_forward_pairs(df, horizon_bars, forecaster,
                                             start=kw.get("start"), step=kw.get("step", 1))
        return self.fit(preds, realized)

    def apply(self, raw: dict, horizon_bars: int | None = None) -> dict:
        out = {}
        for c in SCENARIOS:
            p = float(raw.get(c, 0.0))
            mapped = p
            for lo, hi, obs in self._maps.get(c, []):
                if lo <= p < hi or (hi >= 1.0 and p <= hi):
                    mapped = obs
                    break
            out[c] = mapped
        return out
