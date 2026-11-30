"""Decimal helpers. Financial arithmetic never goes through float."""
from __future__ import annotations

from decimal import ROUND_DOWN, ROUND_HALF_EVEN, Decimal, getcontext

getcontext().prec = 28

CENT = Decimal("0.01")


def D(value) -> Decimal:
    """Convert safely. Floats are converted via str() to avoid binary artefacts."""
    if isinstance(value, Decimal):
        return value
    if isinstance(value, float):
        if value != value or value in (float("inf"), float("-inf")):
            raise ValueError("non-finite number in financial calculation")
        return Decimal(repr(value))
    return Decimal(value)


def money(value) -> Decimal:
    return D(value).quantize(CENT, rounding=ROUND_HALF_EVEN)


def floor_to_lot(qty: Decimal, lot: Decimal) -> Decimal:
    """Round quantity DOWN to a lot multiple (never round risk up)."""
    if lot <= 0:
        raise ValueError("lot size must be positive")
    return (qty / lot).to_integral_value(rounding=ROUND_DOWN) * lot
