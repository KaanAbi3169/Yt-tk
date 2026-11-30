"""Time handling. Internally UTC; display in Europe/Zurich."""
from __future__ import annotations

from datetime import datetime, timezone
from zoneinfo import ZoneInfo

ZURICH = ZoneInfo("Europe/Zurich")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def to_zurich(ts: datetime) -> datetime:
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=timezone.utc)
    return ts.astimezone(ZURICH)


class Clock:
    """Injectable clock so tests and backtests are deterministic."""

    def now(self) -> datetime:
        return utcnow()


class FixedClock(Clock):
    def __init__(self, ts: datetime):
        self.ts = ts

    def now(self) -> datetime:
        return self.ts

    def advance(self, **kw):
        from datetime import timedelta
        self.ts = self.ts + timedelta(**kw)
