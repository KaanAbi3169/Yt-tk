# Forecast-Kalibrierung 2026-12-01 14:43 UTC

Walk-Forward auf **echten** Kraken-Daten, look-ahead-sicher. Gemessen wird die *Kalibrierung* der Szenario-Wahrscheinlichkeiten (bull/side/bear), **nicht** Handelsprofit. Vergangenheit ≠ Zukunft.

**Massstab:** Der ehrliche Vergleich ist die **Klimatologie** (konstant die beobachteten Basisraten vorhersagen), nicht das gleichverteilte 1/3-Modell. Nur ein **positiver Skill-Score** (Brier < Klimatologie-Brier) ist echte Vorhersagekraft. Auf einem unausgewogenen Markt (viel Seitwaerts) ist das 1/3-Modell trivial zu schlagen und beweist nichts.

Hinweis: überlappende Horizont-Returns deflationieren die unabhängige Stichprobe (`sample_size` ≈ n/Horizont); kleine Brier-Differenzen sind Rauschen, solange kein klarer Abstand/Konfidenzintervall vorliegt.

## XBTUSD  (4731 Bars, 2013-10-06 → 2026-09-30)

| Horizont | n | Brier | Klimatologie | Skill (BSS) | Skill? | Trefferquote | Basisraten (b/s/b) |
|---|--:|--:|--:|--:|:--:|--:|---|
| 1d | 2303 | 0.6342 | 0.6141 | -0.0327 | ❌ | 0.491 | 0.26/0.52/0.22 |
| 3d | 2302 | 0.6666 | 0.6434 | -0.0361 | ❌ | 0.403 | 0.30/0.45/0.25 |
| 7d | 2300 | 0.6594 | 0.6440 | -0.0239 | ❌ | 0.407 | 0.31/0.45/0.24 |
| 30d | 2288 | 0.6756 | 0.6549 | -0.0317 | ❌ | 0.372 | 0.36/0.39/0.25 |

## ETHUSD  (4067 Bars, 2015-08-07 → 2026-09-30)

| Horizont | n | Brier | Klimatologie | Skill (BSS) | Skill? | Trefferquote | Basisraten (b/s/b) |
|---|--:|--:|--:|--:|:--:|--:|---|
| 1d | 1971 | 0.6415 | 0.6234 | -0.0290 | ❌ | 0.470 | 0.26/0.50/0.24 |
| 3d | 1970 | 0.6522 | 0.6420 | -0.0159 | ❌ | 0.429 | 0.30/0.46/0.24 |
| 7d | 1968 | 0.6476 | 0.6471 | -0.0007 | ❌ | 0.425 | 0.31/0.44/0.25 |
| 30d | 1956 | 0.6800 | 0.6613 | -0.0283 | ❌ | 0.352 | 0.36/0.37/0.27 |

## SOLUSD  (1932 Bars, 2021-06-17 → 2026-09-30)

| Horizont | n | Brier | Klimatologie | Skill (BSS) | Skill? | Trefferquote | Basisraten (b/s/b) |
|---|--:|--:|--:|--:|:--:|--:|---|
| 1d | 903 | 0.6612 | 0.6585 | -0.0041 | ❌ | 0.377 | 0.29/0.41/0.30 |
| 3d | 902 | 0.6571 | 0.6547 | -0.0037 | ❌ | 0.389 | 0.28/0.42/0.29 |
| 7d | 900 | 0.6549 | 0.6606 | +0.0087 | ✅ | 0.384 | 0.30/0.40/0.30 |
| 30d | 889 | 0.7033 | 0.6631 | -0.0607 | ❌ | 0.349 | 0.30/0.38/0.32 |

_Lesart:_ `Skill?` ✅ = Brier unter der Klimatologie; ❌ = kein Skill, Horizont **nicht** für Handelsentscheidungen verwenden. Ein Skill-Score knapp über 0 (< +0.02) gilt als Rauschen, nicht als Vorhersagekraft.

**Fazit (ehrlich):** Auf diesen Daten/Horizonten schlägt der Forecaster die Klimatologie **nicht** — es gibt derzeit **keinen nachgewiesenen Vorhersage-Skill**. Das Modul ist solide Infrastruktur (kalibriert, look-ahead-sicher), liefert aber **noch keinen handelbaren Vorteil** und wird deshalb nicht zur Trade-Auslösung verdrahtet.
