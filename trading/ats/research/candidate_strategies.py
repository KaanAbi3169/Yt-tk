"""Candidate trading strategies (PROPOSALS, not wired into production).

Each implements the same contract as ats/strategies/library.Strategy:
  generate(df) -> DataFrame[entry, exit, stop_dist, regime], all computable from bars <= t
(look-ahead safe, verified by tests/test_candidate_strategies.py via validation.lookahead_check).

They are validated with the REAL pipeline (ats.research.validate_candidates) and judged by exactly
the same promotion gates as production. They are deliberately NOT added to the production REGISTRY on
disk — the harness registers them in-process for a validation run only. Names are prefixed "cand_" to
avoid any collision with production strategies.
"""
from __future__ import annotations

from dataclasses import dataclass, field

from ats.strategies import indicators as ind
from ats.strategies.library import Strategy


@dataclass
class PullbackUptrend(Strategy):
    """Buy a short-term RSI bounce, but only while price is in a long uptrend (pullback trading)."""
    name: str = "cand_pullback_uptrend"
    params: dict = field(default_factory=lambda: {"rsi_n": 3, "bounce": 15, "exit_rsi": 70, "stop_atr": 2.5})
    allowed_regimes: tuple = ("trend_up", "range_bull")

    def generate(self, df):
        c = df["close"]
        r = ind.rsi(c, self.params["rsi_n"])
        trend = c > ind.sma(c, 200)
        entry = (r.shift(1) < self.params["bounce"]) & (r >= self.params["bounce"]) & trend
        return self._frame(df, entry, r > self.params["exit_rsi"], self.params["stop_atr"])


@dataclass
class BreakoutFast(Strategy):
    """Faster Donchian breakout with a tighter trailing exit (breakout trading variant)."""
    name: str = "cand_breakout_fast"
    params: dict = field(default_factory=lambda: {"entry_n": 20, "exit_n": 10, "stop_atr": 2.0})
    allowed_regimes: tuple = ("trend_up", "high_vol", "range_bull")

    def generate(self, df):
        hi = ind.donchian_high(df, self.params["entry_n"])
        lo = ind.donchian_low(df, self.params["exit_n"])
        return self._frame(df, df["close"] > hi, df["close"] < lo, self.params["stop_atr"])


@dataclass
class VolatilityBreakout(Strategy):
    """Enter when today's close exceeds yesterday's close by k * ATR (volatility breakout)."""
    name: str = "cand_vol_breakout"
    params: dict = field(default_factory=lambda: {"k": 1.0, "ema_exit": 20, "stop_atr": 2.5})
    allowed_regimes: tuple = ("trend_up", "high_vol")

    def generate(self, df):
        c = df["close"]
        a = ind.atr(df, 14)
        trig = c > (c.shift(1) + self.params["k"] * a.shift(1))     # uses t close and t-1 values only
        entry = trig & ~trig.shift(1, fill_value=False)
        return self._frame(df, entry, c < ind.ema(c, self.params["ema_exit"]), self.params["stop_atr"])


@dataclass
class RangeBollinger(Strategy):
    """Mean-revert to the 20-bar mean from below the lower Bollinger band, in range regimes only."""
    name: str = "cand_range_bollinger"
    params: dict = field(default_factory=lambda: {"n": 20, "k": 2.0, "stop_atr": 2.0})
    allowed_regimes: tuple = ("range_bull", "range_bear")

    def generate(self, df):
        c = df["close"]
        mid = ind.sma(c, self.params["n"])
        sd = c.rolling(self.params["n"], min_periods=self.params["n"]).std()
        lower = mid - self.params["k"] * sd
        return self._frame(df, c < lower, c > mid, self.params["stop_atr"])


@dataclass
class DualMomentum(Strategy):
    """Absolute momentum with a long-trend filter (relative/absolute momentum)."""
    name: str = "cand_dual_momentum"
    params: dict = field(default_factory=lambda: {"lookback": 63, "threshold": 0.05, "stop_atr": 3.0})
    allowed_regimes: tuple = ("trend_up", "range_bull")

    def generate(self, df):
        c = df["close"]
        roc = ind.roc(c, self.params["lookback"])
        up = (roc > self.params["threshold"]) & (c > ind.sma(c, 200))
        entry = up & ~up.shift(1, fill_value=False)
        return self._frame(df, entry, roc < 0, self.params["stop_atr"])


@dataclass
class BreakoutConfirmed(Strategy):
    """Donchian breakout confirmed by volatility expansion.

    Iteration 1 hypothesis (pre-registered 2026-12-10): the plain fast Donchian breakout
    (`cand_breakout_fast`) shows a real but thin edge on BTC (OOS Sharpe 1.13, PF 3.53, DSR 0.68) and
    is rejected only on sample size (28 OOS trades < 30) and the deflated-Sharpe gate. Both are a
    per-trade-QUALITY problem: breakout systems bleed on false breakouts in quiet/choppy tape. A
    classic, literature-backed filter is to require the breakout to occur while volatility is EXPANDING
    — today's ATR above its own longer baseline. Breakouts into rising volatility tend to follow
    through; breakouts into flat/contracting volatility tend to fade. This is NOT fit to any single
    loss; it is a standard regime filter, and it is judged out-of-sample by the unchanged gates. The
    filter reduces trade count, so it may well FAIL `oos_trades` even harder — that is a valid, honest
    outcome. The experiment tests whether confirmation lifts per-trade quality enough to matter."""
    name: str = "cand_breakout_confirmed"
    params: dict = field(default_factory=lambda: {"entry_n": 20, "exit_n": 10, "atr_base": 50,
                                                  "atr_mult": 1.1, "stop_atr": 2.0})
    allowed_regimes: tuple = ("trend_up", "high_vol", "range_bull")

    def generate(self, df):
        hi = ind.donchian_high(df, self.params["entry_n"])
        lo = ind.donchian_low(df, self.params["exit_n"])
        a = ind.atr(df, 14)
        base = a.rolling(self.params["atr_base"], min_periods=self.params["atr_base"]).mean()
        vol_expand = a > self.params["atr_mult"] * base      # all inputs <= t (known at close of t)
        entry = (df["close"] > hi) & vol_expand
        return self._frame(df, entry, df["close"] < lo, self.params["stop_atr"])


@dataclass
class BreakoutSlow(Strategy):
    """Slow (long-horizon) Donchian breakout — classic Turtle-style trend following.

    Iteration 2 hypothesis (pre-registered 2026-12-10): Iteration 1 showed the binding problem is not
    the breakout rule itself but the fee hurdle. At Kraken Tier-1 fees a round-trip costs ~1.71 %
    (spread + maker-in/taker-out + slippage), so a fast breakout whose average win is small is eaten by
    costs even when the raw signal is real. A LONGER-horizon breakout (Donchian-55 entry / 20 exit, the
    Turtle "System 2") makes fewer but much larger trades, so the average win is a larger multiple of
    that fixed hurdle — fee AMORTISATION. This is a standard, literature-backed trend system, not fit to
    any single loss, judged out-of-sample by the unchanged gates. Honest risk: the longer horizon means
    few trades per instrument on daily data, so it may FAIL `oos_trades` (<30) — a valid, honest outcome
    that would confirm the sample-size ceiling of single-instrument daily trend following."""
    name: str = "cand_breakout_slow"
    params: dict = field(default_factory=lambda: {"entry_n": 55, "exit_n": 20, "stop_atr": 2.0})
    allowed_regimes: tuple = ("trend_up", "high_vol")

    def generate(self, df):
        hi = ind.donchian_high(df, self.params["entry_n"])
        lo = ind.donchian_low(df, self.params["exit_n"])
        return self._frame(df, df["close"] > hi, df["close"] < lo, self.params["stop_atr"])


CANDIDATES = {s().name: s for s in (PullbackUptrend, BreakoutFast, VolatilityBreakout,
                                    RangeBollinger, DualMomentum, BreakoutConfirmed, BreakoutSlow)}

# Small parameter grids for walk-forward (kept tiny: variants multiply the selection-bias correction).
GRIDS = {
    "cand_pullback_uptrend": {"rsi_n": [2, 3], "bounce": [10, 15]},
    "cand_breakout_fast": {"entry_n": [20, 30], "exit_n": [10]},
    "cand_vol_breakout": {"k": [1.0, 1.5], "ema_exit": [20]},
    "cand_range_bollinger": {"n": [20], "k": [2.0, 2.5]},
    "cand_dual_momentum": {"lookback": [42, 63], "threshold": [0.05, 0.10]},
    "cand_breakout_confirmed": {"entry_n": [20], "atr_mult": [1.0, 1.1]},
    "cand_breakout_slow": {"entry_n": [40, 55], "exit_n": [20]},
}
