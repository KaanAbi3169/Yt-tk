"""Order state machine. Illegal transitions raise – they indicate a bug or a broker anomaly."""
from __future__ import annotations

from ats.core.types import OrderStatus as S

ALLOWED: dict[S, set[S]] = {
    S.NEW: {S.SUBMITTING, S.CANCELED},
    S.SUBMITTING: {S.ACCEPTED, S.REJECTED, S.UNKNOWN, S.PARTIALLY_FILLED, S.FILLED, S.CANCELED},
    S.UNKNOWN: {S.ACCEPTED, S.REJECTED, S.PARTIALLY_FILLED, S.FILLED, S.CANCELED, S.EXPIRED,
                S.NEW},  # NEW only if reconciliation proves the broker never saw the order
    S.ACCEPTED: {S.PARTIALLY_FILLED, S.FILLED, S.CANCEL_PENDING, S.CANCELED, S.EXPIRED, S.UNKNOWN, S.REJECTED},
    S.PARTIALLY_FILLED: {S.PARTIALLY_FILLED, S.FILLED, S.CANCEL_PENDING, S.CANCELED, S.EXPIRED, S.UNKNOWN,
                         S.REJECTED},  # broker may reject the unfilled remainder
    S.CANCEL_PENDING: {S.CANCELED, S.FILLED, S.PARTIALLY_FILLED, S.UNKNOWN},
    S.FILLED: set(), S.CANCELED: set(), S.REJECTED: set(), S.EXPIRED: set(),
}


class IllegalTransition(Exception):
    pass


def transition(cur: S, new: S) -> S:
    if new == cur and cur not in (S.PARTIALLY_FILLED,):
        return cur
    if new not in ALLOWED[cur]:
        raise IllegalTransition(f"{cur.value} -> {new.value}")
    return new
