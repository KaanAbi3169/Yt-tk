"""Portfolio accounting from the fills ledger (Decimal). Average-cost method."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import numpy as np
import pandas as pd

from ats.core.money import D, money
from ats.database.db import Database


@dataclass
class PositionState:
    symbol: str
    qty: Decimal = Decimal(0)
    avg_cost: Decimal = Decimal(0)


@dataclass
class Book:
    positions: dict[str, PositionState] = field(default_factory=dict)
    realized: Decimal = Decimal(0)
    fees: Decimal = Decimal(0)
    closed_trades: list[dict] = field(default_factory=list)


def build_book(db: Database) -> Book:
    book = Book()
    for f in db.q("SELECT * FROM fills ORDER BY ts, id"):
        fx = D(f["fx_to_chf"]) if "fx_to_chf" in f.keys() else Decimal(1)
        sym, qty, px, fee = f["symbol"], D(f["qty"]), D(f["price"]) * fx, D(f["fee"]) * fx   # all in CHF
        p = book.positions.setdefault(sym, PositionState(sym))
        book.fees += fee
        if f["side"] == "BUY":
            p.avg_cost = (p.avg_cost * p.qty + px * qty) / (p.qty + qty)
            p.qty += qty
        else:
            pnl = (px - p.avg_cost) * qty
            book.realized += pnl
            book.closed_trades.append({"symbol": sym, "qty": qty, "entry": p.avg_cost, "exit": px,
                                       "pnl_gross": money(pnl), "fee": fee, "ts": f["ts"]})
            p.qty -= qty
            if p.qty == 0:
                p.avg_cost = Decimal(0)
    book.positions = {s: p for s, p in book.positions.items() if p.qty != 0}
    return book


def consecutive_losses(book: Book) -> int:
    n = 0
    for t in reversed(book.closed_trades):
        if t["pnl_gross"] - t["fee"] < 0:
            n += 1
        else:
            break
    return n


def pnl_since(db: Database, equity_now: Decimal, since: datetime) -> Decimal:
    rows = db.q("SELECT equity FROM equity_snapshots WHERE ts <= ? ORDER BY ts DESC LIMIT 1", (since.isoformat(),))
    if not rows:
        rows = db.q("SELECT equity FROM equity_snapshots ORDER BY ts LIMIT 1")
    return equity_now - D(rows[0]["equity"]) if rows else Decimal(0)


def period_starts(now: datetime) -> dict[str, datetime]:
    now = now.astimezone(timezone.utc)
    day = now.replace(hour=0, minute=0, second=0, microsecond=0)
    return {"day": day, "week": day - timedelta(days=day.weekday()), "month": day.replace(day=1),
            "year": day.replace(month=1, day=1)}


def correlation_matrix(closes: dict[str, pd.Series], window: int = 120) -> pd.DataFrame:
    df = pd.DataFrame(closes).dropna().iloc[-window:]
    return np.log(df).diff().dropna().corr()


def correlated_exposure(symbol: str, corr: pd.DataFrame, position_values: dict[str, Decimal], threshold: float) -> Decimal:
    tot = Decimal(0)
    for s, v in position_values.items():
        if s in corr.columns and symbol in corr.index and float(corr.loc[symbol, s]) > threshold:
            tot += v
    return tot
