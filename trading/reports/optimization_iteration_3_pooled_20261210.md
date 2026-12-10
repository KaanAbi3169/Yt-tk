# Optimierungs-Iteration 3 — gepoolte Diagnose (Forschung, KEIN Gate-Pass)

Dieselbe Regel über alle Instrumente, OOS-Walk-Forward je Instrument, dann gepoolt. Gates unverändert.

| Regel | Trades gepoolt | Pooled Sharpe (Gleichgewicht) | Pooled PF | mittl. Korrelation | Beobachtungen | effektiv N | DSR naiv (ungültig) | DSR effektiv |
|---|--:|--:|--:|--:|--:|--:|--:|--:|
| cand_breakout_fast | 92 | 1.07 | 3.77 | 0.29 | 2357 | 1256 | 0.70 | 0.41 |
| cand_breakout_slow | 65 | 0.81 | 3.70 | 0.33 | 2357 | 1176 | 0.44 | 0.23 |

Je Instrument (Trades / OOS-Sharpe / PF):

- **cand_breakout_fast**: XBTUSD 28 / 1.13 / 3.53; ETHUSD 25 / 0.89 / 5.48; SOLUSD 13 / 0.75 / 4.77; XRPUSD 26 / 0.49 / 2.73
- **cand_breakout_slow**: XBTUSD 17 / 0.94 / 4.80; ETHUSD 17 / 0.61 / 5.38; SOLUSD 10 / 0.88 / 5.41; XRPUSD 21 / 0.22 / 1.70
