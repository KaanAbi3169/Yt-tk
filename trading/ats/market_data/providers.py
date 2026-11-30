"""Market data providers behind one interface.

* SyntheticProvider – reproducible regime-switching GBM data, ALWAYS labeled SIMULATED.
* CsvProvider       – historical OHLCV files (e.g. exported from a broker / data vendor).
Real-time vendor adapters (broker feed, exchange API via CCXT for crypto) implement the
same interface; none is enabled here because the sandbox has no market-data network access.
"""
from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

import numpy as np
import pandas as pd

from ats.core.money import D
from ats.core.types import DataOrigin, Quote

OHLCV = ["open", "high", "low", "close", "volume"]


class MarketDataProvider(ABC):
    origin: DataOrigin
    name: str

    @abstractmethod
    def bars(self, symbol: str, end: datetime | None = None, lookback: int = 400) -> pd.DataFrame:
        """Daily bars indexed by UTC timestamp, columns OHLCV, only bars with ts <= end."""

    @abstractmethod
    def quote(self, symbol: str, at: datetime | None = None) -> Quote: ...

    def symbols(self) -> list[str]:
        return []

    def quote_currency(self, symbol: str) -> str:
        return "CHF"

    def fx_to_chf(self, symbol: str, at: datetime | None = None) -> Decimal:
        """Rate to convert the symbol's quote currency into CHF."""
        return Decimal(1)


class SyntheticProvider(MarketDataProvider):
    origin = DataOrigin.SIMULATED
    name = "synthetic-gbm"

    PROFILES = {
        "SIM_EQ_A": dict(mu=0.08, vol=0.18, price=100.0, adv=400_000),
        "SIM_EQ_B": dict(mu=0.05, vol=0.25, price=50.0, adv=900_000),
        "SIM_EQ_C": dict(mu=0.02, vol=0.30, price=30.0, adv=1_500_000),
        "SIM_BOND_A": dict(mu=0.02, vol=0.06, price=100.0, adv=300_000),
        "SIM_GOLD_A": dict(mu=0.04, vol=0.15, price=180.0, adv=200_000),
    }
    CLASSES = {"SIM_BOND_A": "bond_etf", "SIM_GOLD_A": "commodity_etf"}

    def __init__(self, start: str = "2015-01-01", days: int = 2800, seed: int = 42, spread_bps: float = 4.0):
        self.spread_bps = spread_bps
        self.data: dict[str, pd.DataFrame] = {}
        idx = pd.bdate_range(start=start, periods=days, tz="UTC")
        rng = np.random.default_rng(seed)
        # shared market factor with regime switches -> realistic correlation
        regime = np.cumsum(rng.random(days) < 0.01) % 3
        mkt = rng.normal(0, 1, days)
        for sym, p in self.PROFILES.items():
            beta = 0.0 if "BOND" in sym else (0.3 if "GOLD" in sym else 0.8)
            drift_adj = np.where(regime == 0, 1.0, np.where(regime == 1, -1.5, 0.3))
            dt = 1 / 252
            eps = beta * mkt + np.sqrt(1 - beta ** 2) * rng.normal(0, 1, days)
            vol = p["vol"] * np.where(regime == 1, 1.8, 1.0)
            r = (p["mu"] * drift_adj - 0.5 * vol ** 2) * dt + vol * np.sqrt(dt) * eps
            close = p["price"] * np.exp(np.cumsum(r))
            open_ = np.concatenate([[p["price"]], close[:-1]]) * np.exp(rng.normal(0, vol * 0.1 * np.sqrt(dt), days))
            hi = np.maximum(open_, close) * (1 + np.abs(rng.normal(0, vol * 0.3 * np.sqrt(dt), days)))
            lo = np.minimum(open_, close) * (1 - np.abs(rng.normal(0, vol * 0.3 * np.sqrt(dt), days)))
            volu = (p["adv"] * np.exp(rng.normal(0, 0.3, days))).astype(int)
            self.data[sym] = pd.DataFrame({"open": open_, "high": hi, "low": lo, "close": close, "volume": volu}, index=idx)

    def symbols(self) -> list[str]:
        return list(self.data)

    def bars(self, symbol, end=None, lookback=400):
        df = self.data[symbol]
        if end is not None:
            df = df[df.index <= pd.Timestamp(end)]
        return df.iloc[-lookback:].copy() if lookback else df.copy()

    def quote(self, symbol, at=None):
        df = self.bars(symbol, at, 1)
        last = D(round(float(df["close"].iloc[-1]), 4))
        half = last * D(self.spread_bps) / Decimal(20000)
        ts = df.index[-1].to_pydatetime()
        return Quote(symbol, last - half, last + half, ts, self.origin, self.name)


class CsvProvider(MarketDataProvider):
    """Reads <dir>/<SYMBOL>.csv with columns date,open,high,low,close,volume."""
    name = "csv"

    def __init__(self, directory: str | Path, origin: DataOrigin = DataOrigin.BACKTEST, spread_bps: float = 5.0):
        self.dir, self.origin, self.spread_bps = Path(directory), origin, spread_bps

    def symbols(self):
        return sorted(p.stem for p in self.dir.glob("*.csv"))

    def bars(self, symbol, end=None, lookback=400):
        df = pd.read_csv(self.dir / f"{symbol}.csv", parse_dates=["date"]).set_index("date").sort_index()
        df.index = pd.to_datetime(df.index, utc=True)
        df = df[OHLCV]
        if end is not None:
            df = df[df.index <= pd.Timestamp(end)]
        return df.iloc[-lookback:] if lookback else df

    def quote(self, symbol, at=None):
        df = self.bars(symbol, at, 1)
        last = D(round(float(df["close"].iloc[-1]), 6))
        half = last * D(self.spread_bps) / Decimal(20000)
        return Quote(symbol, last - half, last + half, df.index[-1].to_pydatetime(), self.origin, f"csv:{symbol}")


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


__all__ = ["MarketDataProvider", "SyntheticProvider", "CsvProvider", "timedelta"]
