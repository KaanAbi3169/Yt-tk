"""Probabilistic scenario forecasts from real OHLC history — classical statistics only.

For a given horizon (in bars) the Forecaster estimates, using ONLY bars up to and including the
as-of bar (look-ahead safe):
  * an empirical distribution of horizon log-returns (what the asset actually did over that horizon),
  * a forecast volatility (EWMA of 1-bar returns, scaled by sqrt(horizon)),
  * probabilities of three scenarios — bullish / sideways / bearish — from that distribution,
  * expected price ranges (low/median/high quantiles),
  * statistical entry / exit bands and an invalidation level,
  * an explicit uncertainty score and the sample size behind the estimate.

It is deliberately NOT a point prediction and never a certainty: `is_reliable()` gates out forecasts
with too few samples or too much uncertainty, and the probabilities are meant to be calibrated against
realised outcomes (see calibration.py). No price here feeds money accounting (that stays Decimal); this
module is analytics and uses float, consistent with the backtester.
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field
from datetime import datetime

import numpy as np
import pandas as pd

from ats.core.types import DataOrigin

SCENARIOS = ("bull", "side", "bear")


@dataclass(frozen=True)
class Scenario:
    name: str                 # "bull" | "side" | "bear"
    probability: float        # calibrated-or-raw probability in [0,1]
    price_low: float          # lower expected price for this scenario (quantile-based)
    price_high: float         # upper expected price for this scenario


@dataclass(frozen=True)
class ScenarioForecast:
    symbol: str
    as_of: datetime
    horizon_bars: int
    horizon_label: str
    spot: float
    scenarios: tuple[Scenario, ...]
    exp_return: float          # expected (mean) horizon log-return
    exp_vol: float             # forecast horizon volatility (stdev of log-return)
    price_p10: float           # 10th percentile price over the horizon
    price_p50: float           # median price
    price_p90: float           # 90th percentile price
    entry_zone: tuple[float, float]   # statistical entry band (low, high) for the dominant direction
    exit_zone: tuple[float, float]    # statistical take-profit band
    invalidation: float        # price beyond which the dominant scenario is considered void
    direction: str             # dominant scenario name
    uncertainty: float         # 0 (sharp) .. 1 (no information)
    sample_size: int           # independent horizon observations behind the estimate
    data_origin: DataOrigin = DataOrigin.BACKTEST

    def prob(self, name: str) -> float:
        return next((s.probability for s in self.scenarios if s.name == name), 0.0)

    def is_reliable(self, min_samples: int = 30, max_uncertainty: float = 0.85) -> bool:
        """Whether this forecast is solid enough to act on. A low-information forecast (few samples
        or near-uniform scenario probabilities) returns False — the caller should then do nothing."""
        return self.sample_size >= min_samples and self.uncertainty <= max_uncertainty

    def as_dict(self) -> dict:
        return {
            "symbol": self.symbol, "as_of": self.as_of.isoformat(), "horizon": self.horizon_label,
            "spot": round(self.spot, 8), "direction": self.direction,
            "probabilities": {s.name: round(s.probability, 4) for s in self.scenarios},
            "exp_return": round(self.exp_return, 6), "exp_vol": round(self.exp_vol, 6),
            "price_range": [round(self.price_p10, 8), round(self.price_p50, 8), round(self.price_p90, 8)],
            "entry_zone": [round(self.entry_zone[0], 8), round(self.entry_zone[1], 8)],
            "exit_zone": [round(self.exit_zone[0], 8), round(self.exit_zone[1], 8)],
            "invalidation": round(self.invalidation, 8), "uncertainty": round(self.uncertainty, 4),
            "sample_size": self.sample_size, "reliable": self.is_reliable(),
            "data_origin": self.data_origin.value,
            "note": ("Statistische Bänder/Wahrscheinlichkeiten, KEINE Handelsempfehlung. Nur "
                     "verwenden, wenn is_reliable() UND für diesen Horizont ein positiver "
                     "Kalibrierungs-Skill gegen die Klimatologie nachgewiesen ist (siehe calibration.py)."),
        }


def _ewma_vol(returns: np.ndarray, lam: float = 0.94) -> float:
    """EWMA volatility of 1-bar log-returns (RiskMetrics lambda). Falls back to std for short series."""
    if len(returns) < 2:
        return float("nan")
    weights = lam ** np.arange(len(returns) - 1, -1, -1)
    weights /= weights.sum()
    mean = np.average(returns, weights=weights)
    var = np.average((returns - mean) ** 2, weights=weights)
    return float(math.sqrt(max(var, 0.0)))


@dataclass
class Forecaster:
    """Builds scenario forecasts. `band_k` sets the bull/bear threshold as a multiple of the forecast
    horizon volatility: |return| > band_k*vol is a directional move, otherwise 'sideways'."""
    lookback: int = 500          # max 1-bar returns used for the empirical distribution / vol
    band_k: float = 0.5
    ewma_lambda: float = 0.94
    recalibrator: "object | None" = None   # optional calibration.Recalibrator applied to probabilities

    def forecast(self, df: pd.DataFrame, horizon_bars: int, *, symbol: str = "",
                 horizon_label: str = "", as_of: datetime | None = None,
                 data_origin: DataOrigin = DataOrigin.BACKTEST) -> ScenarioForecast | None:
        """Forecast over `horizon_bars`, using ONLY rows of df (indexed by close time, ascending).
        Returns None when there is not enough history to say anything honest."""
        if horizon_bars < 1:
            raise ValueError("horizon_bars must be >= 1")
        close = df["Close"] if "Close" in df.columns else df["close"]
        closes = close.to_numpy(dtype=float)
        if len(closes) < horizon_bars + 5:
            return None                      # not enough data for even a crude estimate
        spot = float(closes[-1])
        r1 = np.diff(np.log(closes[-(self.lookback + 1):]))           # 1-bar log returns
        # overlapping horizon log-returns: what the asset did over `horizon_bars` historically.
        logc = np.log(closes[-(self.lookback + horizon_bars):])
        hret = logc[horizon_bars:] - logc[:-horizon_bars]
        if hret.size < 5:
            return None
        n_overlap = int(hret.size)
        indep_n = max(1, n_overlap // horizon_bars)                   # overlap deflates independence
        vol_h = _ewma_vol(r1, self.ewma_lambda) * math.sqrt(horizon_bars)
        if not math.isfinite(vol_h) or vol_h <= 0:
            return None
        band = self.band_k * vol_h
        p_bull = float(np.mean(hret > band))
        p_bear = float(np.mean(hret < -band))
        p_side = max(0.0, 1.0 - p_bull - p_bear)
        raw = {"bull": p_bull, "side": p_side, "bear": p_bear}
        if self.recalibrator is not None:
            raw = self.recalibrator.apply(raw, horizon_bars)          # map to calibrated probabilities
            s = sum(raw.values()) or 1.0
            raw = {k: v / s for k, v in raw.items()}
        q = np.quantile(hret, [0.05, 0.10, 0.25, 0.50, 0.75, 0.90, 0.95])
        price = lambda lr: float(spot * math.exp(lr))
        p05, p10, p25, p50, p75, p90, p95 = (price(x) for x in q)
        exp_return = float(np.mean(hret))
        # scenario price bands: bull = median..p90, bear = p10..median, side = p25..p75
        scen = (Scenario("bull", raw["bull"], p50, p90),
                Scenario("side", raw["side"], p25, p75),
                Scenario("bear", raw["bear"], p10, p50))
        direction = max(scen, key=lambda s: s.probability).name
        # statistical bands for the dominant direction (labelled bands, not advice)
        if direction == "bull":
            entry_zone, exit_zone, invalidation = (p10, spot), (p75, p90), p05
        elif direction == "bear":
            entry_zone, exit_zone, invalidation = (spot, p90), (p10, p25), p95
        else:
            entry_zone, exit_zone, invalidation = (p25, p50), (p50, p75), p05
        probs = np.array([raw["bull"], raw["side"], raw["bear"]])
        probs = probs / (probs.sum() or 1.0)
        entropy = float(-np.sum([p * math.log(p) for p in probs if p > 0]) / math.log(len(probs)))
        size_penalty = 1.0 / (1.0 + indep_n / 20.0)                  # few independent samples -> unsure
        uncertainty = float(min(1.0, 0.7 * entropy + 0.3 * size_penalty))
        return ScenarioForecast(
            symbol=symbol, as_of=as_of or _index_ts(df), horizon_bars=horizon_bars,
            horizon_label=horizon_label or f"{horizon_bars}bars", spot=spot, scenarios=scen,
            exp_return=exp_return, exp_vol=vol_h, price_p10=p10, price_p50=p50, price_p90=p90,
            entry_zone=entry_zone, exit_zone=exit_zone, invalidation=invalidation,
            direction=direction, uncertainty=uncertainty, sample_size=indep_n, data_origin=data_origin)


def _index_ts(df: pd.DataFrame) -> datetime:
    idx = df.index[-1]
    return idx.to_pydatetime() if hasattr(idx, "to_pydatetime") else datetime.utcnow()
