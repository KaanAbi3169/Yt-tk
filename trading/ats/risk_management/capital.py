"""Capital development: the risk capital base grows only by the approved reinvestment
share of *realized net* profit (after fees, AI and infrastructure costs), never by
unrealized gains and never above max_total_capital. Losses reduce it immediately."""
from __future__ import annotations

from decimal import Decimal

from ats.risk_management.policy import RiskPolicy


def risk_capital(policy: RiskPolicy, realized_pnl: Decimal, fees: Decimal,
                 ai_costs_chf: Decimal, infra_costs_chf: Decimal,
                 unrealized_pnl: Decimal) -> Decimal:
    start = policy.dec("capital.start_capital")
    ceiling = policy.dec("capital.max_total_capital")
    rate = policy.dec("capital.reinvestment_rate")
    net_realized = realized_pnl - fees - ai_costs_chf - infra_costs_chf
    base = start + (net_realized * rate if net_realized > 0 else net_realized)
    if unrealized_pnl < 0:          # open losses count, open gains don't
        base += unrealized_pnl
    return max(Decimal(0), min(base, ceiling))
