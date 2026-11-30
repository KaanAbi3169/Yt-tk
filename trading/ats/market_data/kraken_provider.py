"""MarketDataProvider backed by REAL Kraken data.

* History: official OHLCVT archive (cached CSV) + committed REST candles (max 720) on top.
* Index = candle CLOSE time (open_ts + interval). A bar is therefore only visible once it is
  complete – `bars(end=t)` can never leak the still-running candle (look-ahead protection).
* quote(): live Ticker when `live=True` and no historical timestamp is requested; for
  historical replay a quote is derived from the last completed close +/- half the configured
  spread and is labelled BACKTEST (never presented as live).
* fx_to_chf(): USD-quoted pairs are converted with Kraken's USDCHF (historical daily close or
  live mid); CHF-quoted pairs use 1.
"""
from __future__ import annotations

import time
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

import pandas as pd

from ats.core.money import D
from ats.core.types import DataOrigin, Quote
from ats.market_data.kraken_history import CACHE, load_csv, top_up_from_rest
from ats.market_data.providers import MarketDataProvider

QUOTE_CCY = {"ZUSD": "USD", "USD": "USD", "CHF": "CHF", "ZCHF": "CHF", "ZEUR": "EUR", "EUR": "EUR"}


class KrakenProvider(MarketDataProvider):
    name = "kraken"

    def __init__(self, universe: list[str], md=None, interval: int = 1440, cache: Path = CACHE, live: bool = False,
                 sim_spread_bps: float = 2.0, rest_top_up: bool = True, min_start: str | None = None, log=lambda *_: None):
        self.universe, self.md, self.interval, self.live = list(universe), md, interval, live
        self.origin = DataOrigin.LIVE if live else DataOrigin.BACKTEST
        self.sim_spread_bps = sim_spread_bps
        self.data: dict[str, pd.DataFrame] = {}
        self.gaps: dict[str, dict] = {}
        self._fx_cache: tuple[float, Decimal] | None = None
        step = pd.Timedelta(minutes=interval)
        for alt in set(self.universe) | {"USDCHF"}:
            f = cache / f"{alt}_{interval}.csv"
            df = load_csv(f) if f.exists() else pd.DataFrame(columns=["open", "high", "low", "close", "volume", "trades"])
            if rest_top_up and md is not None:
                try:
                    df, info = top_up_from_rest(df, md, alt, interval)
                    self.gaps[alt] = info
                    if info["gap"]:
                        log(f"WARNING {alt}: gap between archive end {info['archive_end']} and REST start {info['rest_start']}")
                except Exception as e:   # network down -> archive only, reported
                    self.gaps[alt] = {"rest_error": f"{type(e).__name__}: {e}"}
            if len(df) == 0:
                continue
            df = df.astype(float)
            df.index = df.index + step                          # -> close time
            if min_start:
                df = df[df.index >= pd.Timestamp(min_start, tz="UTC")]
            self.data[alt] = df
        missing = [a for a in self.universe if a not in self.data]
        if missing:
            raise FileNotFoundError(f"no data for {missing} – run: python -m ats.cli data download")

    def symbols(self) -> list[str]:
        return list(self.universe)

    def refresh(self, now: datetime | None = None) -> int:
        """Append newly COMPLETED candles from REST (cheap; call each cycle in live paper mode).
        Returns the number of symbols that received new bars."""
        if self.md is None:
            return 0
        now = now or datetime.now(timezone.utc)
        step = pd.Timedelta(minutes=self.interval)
        n = 0
        for alt, df in list(self.data.items()):
            if pd.Timestamp(now) - df.index[-1] < step:
                continue
            raw = df.copy()
            raw.index = raw.index - step                       # back to open-time for merging
            merged, info = top_up_from_rest(raw, self.md, alt, self.interval)
            merged = merged.astype(float)
            merged.index = merged.index + step
            if len(merged) > len(df):
                n += 1
            self.data[alt] = merged
            self.gaps[alt] = info
        return n

    def bars(self, symbol, end=None, lookback=400):
        df = self.data[symbol]
        if end is not None:
            df = df[df.index <= pd.Timestamp(end)]
        return df.iloc[-lookback:].copy() if lookback else df.copy()

    def quote(self, symbol, at=None):
        if self.live and at is None and self.md is not None:
            return self.md.quote(symbol)
        df = self.bars(symbol, at, 1)
        last = D(round(float(df["close"].iloc[-1]), 8))
        half = last * D(self.sim_spread_bps) / Decimal(20000)
        return Quote(symbol, last - half, last + half, df.index[-1].to_pydatetime(), DataOrigin.BACKTEST, "kraken:ohlc-close")

    def quote_currency(self, symbol: str) -> str:
        if self.md is not None:
            try:
                return QUOTE_CCY.get(self.md.pair(symbol).quote, "USD")
            except Exception:
                pass
        return "CHF" if symbol.endswith("CHF") else "USD"

    def fx_to_chf(self, symbol: str, at: datetime | None = None) -> Decimal:
        ccy = self.quote_currency(symbol)
        if ccy == "CHF":
            return Decimal(1)
        if ccy != "USD":
            raise ValueError(f"no FX source for {ccy}")
        if self.live and at is None and self.md is not None:
            if self._fx_cache and time.time() - self._fx_cache[0] < 300:
                return self._fx_cache[1]
            q = self.md.quote("USDCHF")
            rate = (q.bid + q.ask) / 2
            self._fx_cache = (time.time(), rate)
            return rate
        fx = self.bars("USDCHF", at, 1)
        return D(round(float(fx["close"].iloc[-1]), 6))
