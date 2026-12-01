"""Data quality gate: freshness, completeness, consistency, outliers, cross-source checks."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime

import numpy as np
import pandas as pd

from ats.core.types import Quote


@dataclass
class QualityReport:
    ok: bool
    issues: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


def check_bars(df: pd.DataFrame, now: datetime, max_bar_age_days: int = 4, min_rows: int = 210,
               max_abs_return: float = 0.25) -> QualityReport:
    issues, warns = [], []
    if df is None or df.empty:
        return QualityReport(False, ["no data"])
    if len(df) < min_rows:
        issues.append(f"insufficient history ({len(df)} < {min_rows})")
    if df.index.has_duplicates:
        issues.append("duplicate timestamps")
    if not df.index.is_monotonic_increasing:
        issues.append("timestamps not sorted")
    if df[["open", "high", "low", "close"]].isna().any().any():
        issues.append("missing OHLC values")
    if (df[["open", "high", "low", "close"]] <= 0).any().any():
        issues.append("non-positive prices")
    bad_hl = (df["high"] < df[["open", "close"]].max(axis=1) - 1e-9) | (df["low"] > df[["open", "close"]].min(axis=1) + 1e-9)
    if bad_hl.any():
        issues.append(f"inconsistent high/low on {int(bad_hl.sum())} bars")
    rets = np.log(df["close"]).diff().dropna()
    if (rets.abs() > max_abs_return).any():
        issues.append(f"outlier return > {max_abs_return:.0%} – possible bad tick / split not adjusted")
    if (df["volume"] <= 0).tail(5).any():
        warns.append("zero volume in last 5 bars")
    age_days = (pd.Timestamp(now) - df.index[-1]).total_seconds() / 86400
    if age_days > max_bar_age_days:
        issues.append(f"stale data: last bar {age_days:.1f} days old")
    gaps = df.index.to_series().diff().dt.days.dropna()
    if (gaps > 5).any():
        warns.append(f"{int((gaps > 5).sum())} gaps > 5 days")
    return QualityReport(not issues, issues, warns)


def check_quote(q: Quote, now: datetime, max_age_seconds: float, last_close: float | None = None,
                max_dev: float = 0.10, intraday: bool = False) -> QualityReport:
    issues = []
    if q.bid <= 0 or q.ask <= 0:
        issues.append("non-positive quote")
    if q.ask < q.bid:
        issues.append("crossed quote (ask < bid)")
    if intraday and (now - q.ts).total_seconds() > max_age_seconds:
        issues.append(f"stale quote ({(now - q.ts).total_seconds():.0f}s)")
    if last_close and abs(float(q.mid) / last_close - 1) > max_dev:
        issues.append("quote deviates >10% from last close – contradictory data")
    return QualityReport(not issues, issues)


def cross_check(primary: float, secondary: float, tol: float = 0.01) -> bool:
    """Two independent sources must agree within tol before live trading."""
    return abs(primary / secondary - 1) <= tol
