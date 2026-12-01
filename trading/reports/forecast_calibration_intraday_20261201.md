# Forecast-Kalibrierung Intraday 2026-12-01 15:47 UTC

Walk-Forward auf **echten** Kraken-Intraday-Bars (1h = 60 min, 4h = 240 min), look-ahead-sicher. Massstab ist die **Klimatologie** (Basisraten). Nur positiver Skill-Score ist echte Vorhersagekraft. Gemessen wird Kalibrierung, nicht Profit; Vergangenheit ≠ Zukunft.

## Zeitrahmen 60 min (1h-Bars)

### XBTUSD (102936 Bars, 2013-10-06 → 2026-09-30)

| Horizont | n | Brier | Klimatologie | Skill (BSS) | Skill? | Trefferquote |
|---|--:|--:|--:|--:|:--:|--:|
| 1h | 3427 | 0.6441 | 0.6268 | -0.0276 | ❌ | 0.472 |
| 4h | 3427 | 0.6276 | 0.6195 | -0.0131 | ❌ | 0.504 |
| 24h | 3427 | 0.6349 | 0.6403 | +0.0085 | ❌ | 0.460 |
| 7d | 3420 | 0.7251 | 0.6540 | -0.1087 | ❌ | 0.407 |

### ETHUSD (94244 Bars, 2015-08-07 → 2026-09-30)

| Horizont | n | Brier | Klimatologie | Skill (BSS) | Skill? | Trefferquote |
|---|--:|--:|--:|--:|:--:|--:|
| 1h | 3138 | 0.6526 | 0.6364 | -0.0255 | ❌ | 0.453 |
| 4h | 3138 | 0.6499 | 0.6361 | -0.0217 | ❌ | 0.467 |
| 24h | 3137 | 0.6654 | 0.6530 | -0.0190 | ❌ | 0.409 |
| 7d | 3131 | 0.7138 | 0.6574 | -0.0858 | ❌ | 0.410 |

### SOLUSD (46321 Bars, 2021-06-17 → 2026-09-30)

| Horizont | n | Brier | Klimatologie | Skill (BSS) | Skill? | Trefferquote |
|---|--:|--:|--:|--:|:--:|--:|
| 1h | 1540 | 0.6616 | 0.6512 | -0.0159 | ❌ | 0.425 |
| 4h | 1540 | 0.6628 | 0.6449 | -0.0278 | ❌ | 0.439 |
| 24h | 1540 | 0.6716 | 0.6555 | -0.0246 | ❌ | 0.386 |
| 7d | 1533 | 0.7491 | 0.6651 | -0.1262 | ❌ | 0.374 |

## Zeitrahmen 240 min (4h-Bars)

### XBTUSD (27362 Bars, 2013-10-06 → 2026-09-30)

| Horizont | n | Brier | Klimatologie | Skill (BSS) | Skill? | Trefferquote |
|---|--:|--:|--:|--:|:--:|--:|
| 4h | 2724 | 0.6348 | 0.6195 | -0.0246 | ❌ | 0.492 |
| 24h | 2724 | 0.6539 | 0.6429 | -0.0172 | ❌ | 0.438 |
| 7d | 2720 | 0.6654 | 0.6528 | -0.0194 | ❌ | 0.426 |
| 30d | 2700 | 0.7408 | 0.6561 | -0.1291 | ❌ | 0.412 |

### ETHUSD (23987 Bars, 2015-08-07 → 2026-09-30)

| Horizont | n | Brier | Klimatologie | Skill (BSS) | Skill? | Trefferquote |
|---|--:|--:|--:|--:|:--:|--:|
| 4h | 2387 | 0.6374 | 0.6202 | -0.0278 | ❌ | 0.483 |
| 24h | 2386 | 0.6618 | 0.6480 | -0.0214 | ❌ | 0.420 |
| 7d | 2382 | 0.6667 | 0.6560 | -0.0163 | ❌ | 0.403 |
| 30d | 2363 | 0.7522 | 0.6635 | -0.1336 | ❌ | 0.407 |

### SOLUSD (11586 Bars, 2021-06-17 → 2026-09-30)

| Horizont | n | Brier | Klimatologie | Skill (BSS) | Skill? | Trefferquote |
|---|--:|--:|--:|--:|:--:|--:|
| 4h | 1146 | 0.6542 | 0.6425 | -0.0183 | ❌ | 0.443 |
| 24h | 1146 | 0.6556 | 0.6535 | -0.0031 | ❌ | 0.402 |
| 7d | 1142 | 0.6748 | 0.6609 | -0.0210 | ❌ | 0.389 |
| 30d | 1123 | 0.7711 | 0.6657 | -0.1583 | ❌ | 0.345 |

---
**Fazit (ehrlich):** Auch auf Intraday-Bars (1h/4h) schlägt der Forecaster die Klimatologie nicht – kein nachgewiesener Vorhersage-Skill. Kein handelbarer Vorteil.
