"""Reproducible calibration report for the forecasting module, run on real cached OHLC history.

Honest by construction: it reports the walk-forward Brier score against the uninformed 1/3-each
baseline, the hit rate, the observed base rates and the calibration error (ECE) per horizon. A horizon
that does not beat the baseline is marked — it should not be used. This measures forecast CALIBRATION,
not trading profit; past behaviour does not guarantee future results.
"""
from __future__ import annotations

from datetime import datetime, timezone

import pandas as pd

from ats.forecasting.scenarios import Forecaster
from ats.forecasting.calibration import evaluate_walk_forward

DEFAULT_HORIZONS = [(1, "1d"), (3, "3d"), (7, "7d"), (30, "30d")]


def calibration_report(datasets: dict[str, pd.DataFrame], horizons=None, *,
                        forecaster: Forecaster | None = None, step: int = 2) -> str:
    """datasets: {symbol: OHLC DataFrame (Close, ascending close-time index)}."""
    horizons = horizons or DEFAULT_HORIZONS
    f = forecaster or Forecaster()
    now = datetime.now(timezone.utc)
    L = [f"# Forecast-Kalibrierung {now:%Y-%m-%d %H:%M} UTC", "",
         "Walk-Forward auf **echten** Kraken-Daten, look-ahead-sicher. Gemessen wird die *Kalibrierung* "
         "der Szenario-Wahrscheinlichkeiten (bull/side/bear), **nicht** Handelsprofit. Referenz ist das "
         "uninformierte 1/3-Modell (Brier 0.667). Vergangenheit ≠ Zukunft.", "",
         "Hinweis: überlappende Horizont-Returns deflationieren die unabhängige Stichprobe "
         "(`sample_size` ≈ n/Horizont).", ""]
    for symbol, df in datasets.items():
        span = f"{df.index[0].date()} → {df.index[-1].date()}" if len(df) else "—"
        L += [f"## {symbol}  ({len(df)} Bars, {span})", "",
              "| Horizont | n | Brier | < 0.667? | Trefferquote | Basisraten (bull/side/bear) | ECE (bull/side/bear) |",
              "|---|--:|--:|:--:|--:|---|---|"]
        for h, label in horizons:
            res = evaluate_walk_forward(df, h, f, step=step)
            if res is None:
                L.append(f"| {label} | – | – | – | – | zu wenig Daten | – |")
                continue
            s = res.summary()
            br = s["base_rates"]; ec = s["ece"]
            L.append(
                f"| {label} | {s['n']} | {s['brier']:.4f} | {'✅' if s['beats_uninformed'] else '❌'} | "
                f"{s['hit_rate']:.3f} | {br['bull']:.2f}/{br['side']:.2f}/{br['bear']:.2f} | "
                f"{ec['bull']:.3f}/{ec['side']:.3f}/{ec['bear']:.3f} |")
        L.append("")
    L += ["_Lesart:_ Spalte `< 0.667?` ✅ = der Forecaster ist auf diesem Horizont besser kalibriert "
          "als reines Raten; ❌ = kein Vorteil, Horizont nicht verwenden."]
    return "\n".join(L) + "\n"
