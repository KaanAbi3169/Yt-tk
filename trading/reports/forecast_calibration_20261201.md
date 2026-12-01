# Forecast-Kalibrierung 2026-12-01 14:29 UTC

Walk-Forward auf **echten** Kraken-Daten, look-ahead-sicher. Gemessen wird die *Kalibrierung* der Szenario-Wahrscheinlichkeiten (bull/side/bear), **nicht** Handelsprofit. Referenz ist das uninformierte 1/3-Modell (Brier 0.667). Vergangenheit ≠ Zukunft.

Hinweis: überlappende Horizont-Returns deflationieren die unabhängige Stichprobe (`sample_size` ≈ n/Horizont).

## XBTUSD  (4731 Bars, 2013-10-06 → 2026-09-30)

| Horizont | n | Brier | < 0.667? | Trefferquote | Basisraten (bull/side/bear) | ECE (bull/side/bear) |
|---|--:|--:|:--:|--:|---|---|
| 1d | 2303 | 0.6342 | ✅ | 0.491 | 0.26/0.52/0.22 | 0.042/0.086/0.052 |
| 3d | 2302 | 0.6666 | ✅ | 0.403 | 0.30/0.45/0.25 | 0.050/0.101/0.051 |
| 7d | 2300 | 0.6594 | ✅ | 0.407 | 0.31/0.45/0.24 | 0.047/0.075/0.052 |
| 30d | 2288 | 0.6756 | ❌ | 0.372 | 0.36/0.39/0.25 | 0.084/0.047/0.082 |

## ETHUSD  (4067 Bars, 2015-08-07 → 2026-09-30)

| Horizont | n | Brier | < 0.667? | Trefferquote | Basisraten (bull/side/bear) | ECE (bull/side/bear) |
|---|--:|--:|:--:|--:|---|---|
| 1d | 1971 | 0.6415 | ✅ | 0.470 | 0.26/0.50/0.24 | 0.036/0.088/0.053 |
| 3d | 1970 | 0.6522 | ✅ | 0.429 | 0.30/0.46/0.24 | 0.043/0.066/0.044 |
| 7d | 1968 | 0.6476 | ✅ | 0.425 | 0.31/0.44/0.25 | 0.032/0.039/0.048 |
| 30d | 1956 | 0.6800 | ❌ | 0.352 | 0.36/0.37/0.27 | 0.087/0.056/0.080 |

## SOLUSD  (1932 Bars, 2021-06-17 → 2026-09-30)

| Horizont | n | Brier | < 0.667? | Trefferquote | Basisraten (bull/side/bear) | ECE (bull/side/bear) |
|---|--:|--:|:--:|--:|---|---|
| 1d | 903 | 0.6612 | ✅ | 0.377 | 0.29/0.41/0.30 | 0.042/0.049/0.044 |
| 3d | 902 | 0.6571 | ✅ | 0.389 | 0.28/0.42/0.29 | 0.051/0.040/0.040 |
| 7d | 900 | 0.6549 | ✅ | 0.384 | 0.30/0.40/0.30 | 0.052/0.045/0.039 |
| 30d | 889 | 0.7033 | ❌ | 0.349 | 0.30/0.38/0.32 | 0.138/0.071/0.132 |

_Lesart:_ Spalte `< 0.667?` ✅ = der Forecaster ist auf diesem Horizont besser kalibriert als reines Raten; ❌ = kein Vorteil, Horizont nicht verwenden.
