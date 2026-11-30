"""Data-driven selection of tradable Kraken spot pairs.

Criteria (all measured, nothing assumed):
  * 24h traded value (Ticker v[1] * p[1]) converted to USD  -> liquidity
  * relative bid/ask spread                                  -> execution cost
  * realised volatility (daily log returns, 90 d)            -> stop distance vs fees
  * history length and data quality of the daily candles     -> backtest reliability
  * fee drag = round-trip fee / typical stop distance        -> can a trade beat its costs?
Excluded: stablecoins, fiat-vs-fiat, wrapped/derivative tokens, pairs not 'online'.
"""
from __future__ import annotations

import math
from dataclasses import asdict, dataclass

import numpy as np

STABLE = {"USDT", "USDC", "DAI", "PYUSD", "EURT", "TUSD", "USDG", "RLUSD", "USDQ", "USDR", "EURQ", "EURR", "FDUSD", "USD1"}
FIAT = {"ZUSD", "USD", "ZEUR", "EUR", "CHF", "ZGBP", "GBP", "ZCAD", "CAD", "ZJPY", "JPY", "AUD", "ZAUD"}


@dataclass
class PairScore:
    altname: str
    quote: str
    volume_usd_24h: float
    spread_bps: float
    vol_annual: float
    history_days: int
    fee_drag: float
    score: float
    eligible: bool
    reasons: list


def score_pairs(md, quotes=("ZUSD", "CHF"), taker_fee: float = 0.008, maker_fee: float = 0.004,
                min_volume_usd: float = 5e6, max_spread_bps: float = 15.0, top_n_detail: int = 25) -> list[PairScore]:
    pairs = md.pairs()
    cand = {a: p for a, p in pairs.items() if p.quote in quotes and p.status == "online"
            and p.base.lstrip("XZ") not in STABLE and p.base not in FIAT and not a.endswith(".d")}
    tick = {}
    alts = list(cand)
    for i in range(0, len(alts), 50):
        tick.update(md.ticker(alts[i:i + 50]))
    usdchf = float(md.ticker(["USDCHF"])["USDCHF"]["c"][0])
    rows = []
    for a, p in cand.items():
        t = tick.get(a)
        if not t:
            continue
        val = float(t["v"][1]) * float(t["p"][1])
        if p.quote == "CHF":
            val /= usdchf
        bid, ask = float(t["b"][0]), float(t["a"][0])
        spread = (ask - bid) / ((ask + bid) / 2) * 1e4 if bid > 0 else 1e9
        rows.append((a, p.quote, val, spread))
    rows.sort(key=lambda r: -r[2])
    out = []
    for a, q, val, spread in rows[:top_n_detail]:
        ohlc = md.ohlc(a, 1440)[:-1]
        closes = np.array([float(r[4]) for r in ohlc])
        rets = np.diff(np.log(closes))[-90:] if len(closes) > 30 else np.array([0.0])
        vol = float(rets.std() * math.sqrt(365))
        stop = max(vol / math.sqrt(365) * 3, 1e-6)               # ~3 daily sigma stop
        drag = (maker_fee + taker_fee) / stop                      # fee share of the risk unit
        reasons = []
        if val < min_volume_usd:
            reasons.append(f"24h volume {val / 1e6:.1f}M USD < {min_volume_usd / 1e6:.0f}M")
        if spread > max_spread_bps:
            reasons.append(f"spread {spread:.1f} bp > {max_spread_bps}")
        if len(ohlc) < 700:
            reasons.append(f"only {len(ohlc)} daily candles via REST")
        if drag > 0.25:
            reasons.append(f"fees = {drag:.0%} of a 3-sigma stop")
        score = math.log10(max(val, 1)) - spread / 10 - drag * 4
        out.append(PairScore(a, q, round(val), round(spread, 2), round(vol, 3), len(ohlc), round(drag, 3), round(score, 3),
                             not reasons, reasons))
    return sorted(out, key=lambda s: -s.score)


def as_table(scores: list[PairScore]) -> str:
    lines = ["| Paar | Quote | 24h-Volumen USD | Spread bp | Vola p.a. | Gebühren/Stop | Score | Geeignet | Gründe |",
             "|---|---|---|---|---|---|---|---|---|"]
    for s in scores:
        lines.append(f"| {s.altname} | {s.quote} | {s.volume_usd_24h:,.0f} | {s.spread_bps} | {s.vol_annual:.0%} | {s.fee_drag:.0%} | "
                     f"{s.score} | {'ja' if s.eligible else 'nein'} | {'; '.join(s.reasons) or '–'} |")
    return "\n".join(lines)


__all__ = ["score_pairs", "as_table", "PairScore", "asdict"]
