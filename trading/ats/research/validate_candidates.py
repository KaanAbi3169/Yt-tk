"""Validate the candidate strategies with the REAL pipeline, on real cached Kraken history.

Reuses ats.backtesting.validation.validate_strategy and the exact production cost model (via
cli._bt_config), judged by the same promotion gates. Candidates are registered into the library
REGISTRY in-process only (no file, DB or config change; nothing wired into live/paper). The result is
an honest report of which candidates pass the gates — expected to be few or none, which is a valid
outcome (a strategy with no edge after costs must not trade).
"""
from __future__ import annotations

import itertools
import warnings
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

from ats.market_data import kraken_history as kh
from ats.research.candidate_strategies import CANDIDATES, GRIDS

DEFAULT_SYMBOLS = ["XBTUSD", "ETHUSD", "SOLUSD", "XRPUSD"]
# resolved relative to the repo (trading/), so the harness works from any working directory
DATA_DIR = Path(__file__).resolve().parents[2] / "data" / "kraken" / "ohlcvt"
VALIDATION_START = "2018-01-01"


def register_candidates() -> list[str]:
    """Register candidates into the library REGISTRY for THIS process only (validation reuse)."""
    from ats.strategies.library import REGISTRY
    REGISTRY.update(CANDIDATES)
    return list(CANDIDATES)


def _load(symbol: str) -> pd.DataFrame | None:
    p = DATA_DIR / f"{symbol}_1440.csv"
    if not p.exists():
        return None
    df = kh.load_csv(p)
    return df[df.index >= VALIDATION_START]


def _bt():
    try:
        from ats.cli import _bt_config            # exact production cost parity
        return _bt_config()
    except Exception as e:                        # pragma: no cover - fallback if cli/config absent
        from ats.backtesting.engine import BTConfig, Costs
        warnings.warn(f"cli._bt_config unavailable ({type(e).__name__}): using documented fallback "
                      "costs — results may NOT match production cost parity", RuntimeWarning)
        return BTConfig(initial_capital=1000.0, periods_per_year=365, lot_size=1e-8,
                        costs=Costs(spread_bps=2, slippage_bps=5, fee_bps=80, min_fee=0.0, fx_bps=20,
                                    entry_fee_bps=40, exit_fee_bps=80, participation=0.001))


def run(symbols: list[str] | None = None) -> dict:
    """Returns {candidate: {symbol: ValidationReport}}. Heavy — minutes on full history."""
    from ats.backtesting.validation import validate_strategy
    register_candidates()
    symbols = symbols or DEFAULT_SYMBOLS
    data = {s: _load(s) for s in symbols}
    data = {s: d for s, d in data.items() if d is not None and len(d) > 800}
    total_variants = sum(len(list(itertools.product(*g.values()))) for g in GRIDS.values()) * len(data)
    btc = _bt()
    out: dict = {}
    for name in CANDIDATES:
        out[name] = {}
        for s, df in data.items():
            out[name][s] = validate_strategy(df, name, GRIDS[name], btc,
                                             total_variants_tested=total_variants,
                                             train_bars=730, test_bars=365)
    return out


def report_md(results: dict) -> str:
    now = datetime.now(timezone.utc)
    L = [f"# Kandidaten-Strategien – Validierung {now:%Y-%m-%d %H:%M} UTC", "",
         "VORSCHLAG. Kandidaten aus `ats/research/candidate_strategies.py`, geprüft mit der **echten** "
         "Validierungs-Pipeline auf **echten** Kraken-Daten (ab " + VALIDATION_START + ", reale Kosten: "
         "Maker-Einstieg/Taker-Ausstieg, Spread, Slippage, FX). Dieselben Promotion-Gates wie in der "
         "Produktion. Nichts ist verdrahtet; eine Aufnahme in `ats/strategies/` erfordert deine Freigabe.",
         "", "Eine hohe Trefferquote allein ist kein Beweis. REJECTED bedeutet: kein belegter Vorteil "
         "nach Kosten → die Strategie darf **nicht** handeln.", ""]
    any_pass = False
    for name, per_sym in results.items():
        L += [f"## {name}", "",
              "| Symbol | Ergebnis | OOS-Trades | Sharpe | PF | MaxDD | DSR | nicht bestandene Gates |",
              "|---|:--:|--:|--:|--:|--:|--:|---|"]
        for s, r in per_sym.items():
            m = r.details["oos_metrics"]
            failed = ",".join(k for k, v in r.gates.items() if not v) or "–"
            any_pass = any_pass or r.passed
            L.append(f"| {s} | {'✅ PASS' if r.passed else '❌ REJECTED'} | {m['trades']} | "
                     f"{m['sharpe']:.2f} | {m['profit_factor']:.2f} | {m['max_drawdown']:.1%} | "
                     f"{r.details['deflated_sharpe_prob']:.2f} | {failed} |")
        L.append("")
    L += ["---", ("**Fazit:** Mindestens ein Kandidat besteht die Gates auf ≥1 Symbol — Kandidat dem "
                  "Eigentümer zur Aufnahme in `ats/strategies/` vorschlagen (danach Shadow/Paper).")
          if any_pass else
          ("**Fazit (ehrlich):** Kein Kandidat besteht die Gates auf echten Daten nach Kosten. Das ist "
           "ein gültiges Ergebnis — die Kandidaten werden **nicht** aufgenommen und handeln nicht. Die "
           "bestehenden 5 Strategien sind ebenfalls REJECTED; nach aktuellen Kraken-Gebühren (0.40/0.80 %) "
           "zeigt keine der geprüften Regeln einen belegten Vorteil.")]
    return "\n".join(L) + "\n"
