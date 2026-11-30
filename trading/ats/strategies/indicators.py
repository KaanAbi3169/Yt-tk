"""Causal indicators: every value at bar t uses only data up to and including bar t."""
from __future__ import annotations

import numpy as np
import pandas as pd


def sma(s: pd.Series, n: int) -> pd.Series:
    return s.rolling(n, min_periods=n).mean()


def ema(s: pd.Series, n: int) -> pd.Series:
    return s.ewm(span=n, adjust=False, min_periods=n).mean()


def atr(df: pd.DataFrame, n: int = 14) -> pd.Series:
    pc = df["close"].shift(1)
    tr = pd.concat([df["high"] - df["low"], (df["high"] - pc).abs(), (df["low"] - pc).abs()], axis=1).max(axis=1)
    return tr.ewm(alpha=1 / n, adjust=False, min_periods=n).mean()


def rsi(s: pd.Series, n: int = 14) -> pd.Series:
    d = s.diff()
    up = d.clip(lower=0).ewm(alpha=1 / n, adjust=False, min_periods=n).mean()
    dn = (-d.clip(upper=0)).ewm(alpha=1 / n, adjust=False, min_periods=n).mean()
    rs = up / dn.replace(0, np.nan)
    return 100 - 100 / (1 + rs)


def roc(s: pd.Series, n: int) -> pd.Series:
    return s / s.shift(n) - 1


def realized_vol(s: pd.Series, n: int = 20) -> pd.Series:
    return np.log(s).diff().rolling(n, min_periods=n).std() * np.sqrt(252)


def donchian_high(df: pd.DataFrame, n: int) -> pd.Series:
    return df["high"].rolling(n, min_periods=n).max().shift(1)   # prior n bars, excludes today


def donchian_low(df: pd.DataFrame, n: int) -> pd.Series:
    return df["low"].rolling(n, min_periods=n).min().shift(1)


def efficiency_ratio(s: pd.Series, n: int = 20) -> pd.Series:
    """Kaufman efficiency ratio: 1 = clean trend, 0 = noise."""
    change = (s - s.shift(n)).abs()
    path = s.diff().abs().rolling(n, min_periods=n).sum()
    return change / path.replace(0, np.nan)


def regime(df: pd.DataFrame) -> pd.Series:
    """Deterministic market regime label per bar."""
    c = df["close"]
    trend_up = c > sma(c, 200)
    er = efficiency_ratio(c, 20)
    vol = realized_vol(c, 20)
    vol_hi = vol > vol.rolling(250, min_periods=60).quantile(0.8)
    lab = np.where(vol_hi, "high_vol", np.where(er > 0.3, np.where(trend_up, "trend_up", "trend_down"),
                                               np.where(trend_up, "range_bull", "range_bear")))
    out = pd.Series(lab, index=df.index)
    out[c.isna() | sma(c, 200).isna()] = "unknown"
    return out
