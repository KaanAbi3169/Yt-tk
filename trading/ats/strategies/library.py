"""Strategy library. Long-only, no averaging down, no martingale, ATR-based stops.

Contract: `generate(df)` returns a DataFrame aligned to df with columns
  entry (bool)    – enter at NEXT bar open
  exit (bool)     – exit at NEXT bar open
  stop_dist (float) – initial stop distance in price units
  allowed_regimes – class attribute used by the regime filter
All columns must be computable from bars <= t (verified by tests/test_lookahead.py).
"""
from __future__ import annotations

from dataclasses import dataclass, field

import pandas as pd

from ats.strategies import indicators as ind


@dataclass
class Strategy:
    name: str = "base"
    version: str = "1.0"
    params: dict = field(default_factory=dict)
    allowed_regimes: tuple = ("trend_up", "range_bull", "range_bear", "trend_down", "high_vol")

    def generate(self, df: pd.DataFrame) -> pd.DataFrame:  # pragma: no cover
        raise NotImplementedError

    def _frame(self, df, entry, exit_, stop_mult=3.0):
        a = ind.atr(df, 14)
        reg = ind.regime(df)
        out = pd.DataFrame(index=df.index)
        out["entry"] = (entry & reg.isin(self.allowed_regimes)).fillna(False).astype(bool)
        out["exit"] = exit_.fillna(False).astype(bool)
        out["stop_dist"] = a * stop_mult
        out["regime"] = reg
        return out


@dataclass
class TrendFollowing(Strategy):
    name: str = "trend_sma"
    params: dict = field(default_factory=lambda: {"fast": 50, "slow": 200, "stop_atr": 3.0})
    allowed_regimes: tuple = ("trend_up", "range_bull")

    def generate(self, df):
        f, s = ind.sma(df["close"], self.params["fast"]), ind.sma(df["close"], self.params["slow"])
        cross_up = (f > s) & (f.shift(1) <= s.shift(1))
        return self._frame(df, cross_up, f < s, self.params["stop_atr"])


@dataclass
class Momentum(Strategy):
    name: str = "momentum_roc"
    params: dict = field(default_factory=lambda: {"lookback": 126, "threshold": 0.08, "stop_atr": 3.0})
    allowed_regimes: tuple = ("trend_up", "range_bull")

    def generate(self, df):
        r = ind.roc(df["close"], self.params["lookback"])
        above = r > self.params["threshold"]
        return self._frame(df, above & ~above.shift(1, fill_value=False), r < 0, self.params["stop_atr"])


@dataclass
class MeanReversion(Strategy):
    name: str = "meanrev_rsi"
    params: dict = field(default_factory=lambda: {"rsi_n": 3, "entry": 10, "exit": 60, "stop_atr": 2.5})
    allowed_regimes: tuple = ("range_bull", "trend_up")   # buy dips only above the 200d SMA

    def generate(self, df):
        r = ind.rsi(df["close"], self.params["rsi_n"])
        trend_ok = df["close"] > ind.sma(df["close"], 200)
        return self._frame(df, (r < self.params["entry"]) & trend_ok, r > self.params["exit"], self.params["stop_atr"])


@dataclass
class Breakout(Strategy):
    name: str = "breakout_donchian"
    params: dict = field(default_factory=lambda: {"entry_n": 55, "exit_n": 20, "stop_atr": 2.5})
    allowed_regimes: tuple = ("trend_up", "range_bull", "high_vol")

    def generate(self, df):
        hi, lo = ind.donchian_high(df, self.params["entry_n"]), ind.donchian_low(df, self.params["exit_n"])
        return self._frame(df, df["close"] > hi, df["close"] < lo, self.params["stop_atr"])


@dataclass
class VolTargetTrend(Strategy):
    """Trend filter that refuses entries in high-volatility regimes (volatility-based)."""
    name: str = "voltrend"
    params: dict = field(default_factory=lambda: {"ema": 100, "stop_atr": 3.0})
    allowed_regimes: tuple = ("trend_up",)

    def generate(self, df):
        e = ind.ema(df["close"], self.params["ema"])
        up = df["close"] > e
        return self._frame(df, up & ~up.shift(1, fill_value=False), df["close"] < e, self.params["stop_atr"])


REGISTRY = {s().name: s for s in (TrendFollowing, Momentum, MeanReversion, Breakout, VolTargetTrend)}


def build(name: str, **params) -> Strategy:
    s = REGISTRY[name]()
    s.params = {**s.params, **params}
    return s
