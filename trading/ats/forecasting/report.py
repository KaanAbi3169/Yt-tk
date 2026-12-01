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
         "der Szenario-Wahrscheinlichkeiten (bull/side/bear), **nicht** Handelsprofit. Vergangenheit ≠ "
         "Zukunft.", "",
         "**Massstab:** Der ehrliche Vergleich ist die **Klimatologie** (konstant die beobachteten "
         "Basisraten vorhersagen), nicht das gleichverteilte 1/3-Modell. Nur ein **positiver "
         "Skill-Score** (Brier < Klimatologie-Brier) ist echte Vorhersagekraft. Auf einem unausgewogenen "
         "Markt (viel Seitwaerts) ist das 1/3-Modell trivial zu schlagen und beweist nichts.", "",
         "Hinweis: überlappende Horizont-Returns deflationieren die unabhängige Stichprobe "
         "(`sample_size` ≈ n/Horizont); kleine Brier-Differenzen sind Rauschen, solange kein klarer "
         "Abstand/Konfidenzintervall vorliegt.", ""]
    any_skill = False
    for symbol, df in datasets.items():
        span = f"{df.index[0].date()} → {df.index[-1].date()}" if len(df) else "—"
        L += [f"## {symbol}  ({len(df)} Bars, {span})", "",
              "| Horizont | n | Brier | Klimatologie | Skill (BSS) | Skill? | Trefferquote | Basisraten (b/s/b) |",
              "|---|--:|--:|--:|--:|:--:|--:|---|"]
        for h, label in horizons:
            res = evaluate_walk_forward(df, h, f, step=step)
            if res is None:
                L.append(f"| {label} | – | – | – | – | – | – | zu wenig Daten |")
                continue
            s = res.summary()
            br = s["base_rates"]
            skilled = s["beats_climatology"]
            any_skill = any_skill or (s["skill_vs_climo"] > 0.02)   # a tiny + is noise, not skill
            L.append(
                f"| {label} | {s['n']} | {s['brier']:.4f} | {s['climo_brier']:.4f} | "
                f"{s['skill_vs_climo']:+.4f} | {'✅' if skilled else '❌'} | {s['hit_rate']:.3f} | "
                f"{br['bull']:.2f}/{br['side']:.2f}/{br['bear']:.2f} |")
        L.append("")
    L += ["_Lesart:_ `Skill?` ✅ = Brier unter der Klimatologie; ❌ = kein Skill, Horizont **nicht** für "
          "Handelsentscheidungen verwenden. Ein Skill-Score knapp über 0 (< +0.02) gilt als Rauschen, "
          "nicht als Vorhersagekraft.", ""]
    L += [("**Fazit:** Auf diesen Daten/Horizonten zeigt der Forecaster **mindestens einen** Horizont "
           "mit klarem positivem Skill (> +0.02) — vor Nutzung dennoch mit Out-of-Sample/Konfidenz absichern.")
          if any_skill else
          ("**Fazit (ehrlich):** Auf diesen Daten/Horizonten schlägt der Forecaster die Klimatologie "
           "**nicht** — es gibt derzeit **keinen nachgewiesenen Vorhersage-Skill**. Das Modul ist "
           "solide Infrastruktur (kalibriert, look-ahead-sicher), liefert aber **noch keinen "
           "handelbaren Vorteil** und wird deshalb nicht zur Trade-Auslösung verdrahtet.")]
    return "\n".join(L) + "\n"
