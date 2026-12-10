# Kandidaten-Strategien – Validierung 2026-12-10 08:05 UTC

VORSCHLAG. Kandidaten aus `ats/research/candidate_strategies.py`, geprüft mit der **echten** Validierungs-Pipeline auf **echten** Kraken-Daten (ab 2018-01-01, reale Kosten: Maker-Einstieg/Taker-Ausstieg, Spread, Slippage, FX). Dieselben Promotion-Gates wie in der Produktion. Nichts ist verdrahtet; eine Aufnahme in `ats/strategies/` erfordert deine Freigabe.

Eine hohe Trefferquote allein ist kein Beweis. REJECTED bedeutet: kein belegter Vorteil nach Kosten → die Strategie darf **nicht** handeln.

## cand_pullback_uptrend

| Symbol | Ergebnis | OOS-Trades | Sharpe | PF | MaxDD | DSR | nicht bestandene Gates |
|---|:--:|--:|--:|--:|--:|--:|---|
| XBTUSD | ❌ REJECTED | 47 | -1.33 | 0.19 | -6.2% | 0.00 | oos_sharpe,profit_factor,deflated_sharpe,monte_carlo,beats_benchmark_risk_adj,parameter_stability,survives_stress |
| ETHUSD | ❌ REJECTED | 51 | -0.37 | 0.57 | -2.7% | 0.00 | oos_sharpe,profit_factor,deflated_sharpe,monte_carlo,beats_benchmark_risk_adj,parameter_stability,survives_stress |
| SOLUSD | ❌ REJECTED | 14 | 0.02 | 1.02 | -1.2% | 0.01 | oos_trades,oos_sharpe,profit_factor,deflated_sharpe,monte_carlo,beats_benchmark_risk_adj,parameter_stability |
| XRPUSD | ❌ REJECTED | 47 | -0.66 | 0.44 | -3.1% | 0.00 | oos_sharpe,profit_factor,deflated_sharpe,monte_carlo,beats_benchmark_risk_adj,parameter_stability,survives_stress |

## cand_breakout_fast

| Symbol | Ergebnis | OOS-Trades | Sharpe | PF | MaxDD | DSR | nicht bestandene Gates |
|---|:--:|--:|--:|--:|--:|--:|---|
| XBTUSD | ❌ REJECTED | 28 | 1.13 | 3.53 | -3.9% | 0.65 | oos_trades,deflated_sharpe |
| ETHUSD | ❌ REJECTED | 25 | 0.89 | 5.48 | -4.0% | 0.41 | oos_trades,deflated_sharpe,beats_benchmark_risk_adj |
| SOLUSD | ❌ REJECTED | 13 | 0.75 | 4.77 | -7.2% | 0.13 | oos_trades,deflated_sharpe,beats_benchmark_risk_adj,parameter_stability |
| XRPUSD | ❌ REJECTED | 26 | 0.49 | 2.73 | -9.8% | 0.11 | oos_trades,oos_sharpe,deflated_sharpe,beats_benchmark_risk_adj |

## cand_vol_breakout

| Symbol | Ergebnis | OOS-Trades | Sharpe | PF | MaxDD | DSR | nicht bestandene Gates |
|---|:--:|--:|--:|--:|--:|--:|---|
| XBTUSD | ❌ REJECTED | 33 | 0.89 | 3.21 | -3.0% | 0.40 | deflated_sharpe,beats_benchmark_risk_adj |
| ETHUSD | ❌ REJECTED | 30 | 0.15 | 1.24 | -3.7% | 0.02 | oos_sharpe,deflated_sharpe,monte_carlo,beats_benchmark_risk_adj,parameter_stability |
| SOLUSD | ❌ REJECTED | 14 | 0.96 | 5.94 | -5.4% | 0.21 | oos_trades,deflated_sharpe,monte_carlo,beats_benchmark_risk_adj,parameter_stability |
| XRPUSD | ❌ REJECTED | 32 | 0.36 | 1.82 | -6.2% | 0.05 | oos_sharpe,deflated_sharpe,beats_benchmark_risk_adj |

## cand_range_bollinger

| Symbol | Ergebnis | OOS-Trades | Sharpe | PF | MaxDD | DSR | nicht bestandene Gates |
|---|:--:|--:|--:|--:|--:|--:|---|
| XBTUSD | ❌ REJECTED | 30 | -0.40 | 0.64 | -3.9% | 0.00 | oos_sharpe,profit_factor,deflated_sharpe,monte_carlo,beats_benchmark_risk_adj,parameter_stability,survives_stress |
| ETHUSD | ❌ REJECTED | 27 | -0.27 | 0.74 | -3.7% | 0.00 | oos_trades,oos_sharpe,profit_factor,deflated_sharpe,monte_carlo,beats_benchmark_risk_adj,parameter_stability,survives_stress |
| SOLUSD | ❌ REJECTED | 16 | -0.12 | 0.89 | -1.3% | 0.00 | oos_trades,oos_sharpe,profit_factor,deflated_sharpe,monte_carlo,beats_benchmark_risk_adj,parameter_stability,survives_stress |
| XRPUSD | ❌ REJECTED | 25 | 0.12 | 1.21 | -2.4% | 0.01 | oos_trades,oos_sharpe,deflated_sharpe,monte_carlo,beats_benchmark_risk_adj,parameter_stability |

## cand_dual_momentum

| Symbol | Ergebnis | OOS-Trades | Sharpe | PF | MaxDD | DSR | nicht bestandene Gates |
|---|:--:|--:|--:|--:|--:|--:|---|
| XBTUSD | ❌ REJECTED | 26 | 0.85 | 2.83 | -3.9% | 0.37 | oos_trades,deflated_sharpe,beats_benchmark_risk_adj |
| ETHUSD | ❌ REJECTED | 23 | 0.49 | 2.70 | -3.4% | 0.12 | oos_trades,oos_sharpe,deflated_sharpe,beats_benchmark_risk_adj |
| SOLUSD | ❌ REJECTED | 10 | 0.88 | 6.01 | -4.4% | 0.18 | oos_trades,deflated_sharpe,beats_benchmark_risk_adj,parameter_stability |
| XRPUSD | ❌ REJECTED | 22 | 0.39 | 3.28 | -7.9% | 0.07 | oos_trades,oos_sharpe,deflated_sharpe,beats_benchmark_risk_adj |

## cand_breakout_confirmed

| Symbol | Ergebnis | OOS-Trades | Sharpe | PF | MaxDD | DSR | nicht bestandene Gates |
|---|:--:|--:|--:|--:|--:|--:|---|
| XBTUSD | ❌ REJECTED | 20 | 0.81 | 3.29 | -3.0% | 0.33 | oos_trades,deflated_sharpe,beats_benchmark_risk_adj |
| ETHUSD | ❌ REJECTED | 21 | 0.48 | 2.69 | -3.2% | 0.11 | oos_trades,oos_sharpe,deflated_sharpe,beats_benchmark_risk_adj |
| SOLUSD | ❌ REJECTED | 9 | 0.73 | 5.79 | -7.9% | 0.12 | oos_trades,deflated_sharpe,monte_carlo,beats_benchmark_risk_adj,parameter_stability |
| XRPUSD | ❌ REJECTED | 18 | 0.51 | 3.69 | -8.3% | 0.11 | oos_trades,deflated_sharpe,beats_benchmark_risk_adj |

## cand_breakout_slow

| Symbol | Ergebnis | OOS-Trades | Sharpe | PF | MaxDD | DSR | nicht bestandene Gates |
|---|:--:|--:|--:|--:|--:|--:|---|
| XBTUSD | ❌ REJECTED | 17 | 0.94 | 4.80 | -4.6% | 0.45 | oos_trades,deflated_sharpe,beats_benchmark_risk_adj |
| ETHUSD | ❌ REJECTED | 17 | 0.61 | 5.38 | -8.9% | 0.19 | oos_trades,deflated_sharpe,beats_benchmark_risk_adj |
| SOLUSD | ❌ REJECTED | 10 | 0.88 | 5.41 | -10.0% | 0.19 | oos_trades,deflated_sharpe,monte_carlo,beats_benchmark_risk_adj,parameter_stability |
| XRPUSD | ❌ REJECTED | 21 | 0.22 | 1.70 | -13.7% | 0.03 | oos_trades,oos_sharpe,deflated_sharpe,monte_carlo,beats_benchmark_risk_adj,survives_stress |

---
**Fazit (ehrlich):** Kein Kandidat besteht die Gates auf echten Daten nach Kosten. Das ist ein gültiges Ergebnis — die Kandidaten werden **nicht** aufgenommen und handeln nicht. Die bestehenden 5 Strategien sind ebenfalls REJECTED; nach aktuellen Kraken-Gebühren (0.40/0.80 %) zeigt keine der geprüften Regeln einen belegten Vorteil.
