# Strategie-Validierung 2026-11-30 08:29 UTC

Datenquelle: **SIMULATED** (synthetic-gbm). Ergebnisse auf synthetischen Daten sagen NICHTS über reale Märkte aus.

Getestete Varianten gesamt (Selektions-Bias-Korrektur): 16 Parameter-Kombinationen × 5 Symbole

## trend_sma → **REJECTED** (bestanden auf 0% der Symbole)

| Symbol | OOS-Trades | Sharpe | PF | MaxDD | DSR | Benchmark-Sharpe | Gates nicht bestanden |
|---|---|---|---|---|---|---|---|
| SIM_EQ_A | 4 | 0.38 | 3.26 | -1.0% | 0.08 | -0.16 | oos_trades, oos_sharpe, deflated_sharpe, monte_carlo, parameter_stability |
| SIM_EQ_B | 3 | -0.23 | 0.00 | -2.1% | 0.00 | -0.30 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, parameter_stability, survives_stress |
| SIM_EQ_C | 2 | -0.23 | 0.00 | -2.4% | 0.00 | -0.05 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability |
| SIM_BOND_A | 3 | -0.42 | 0.00 | -1.2% | 0.00 | -0.67 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, parameter_stability, survives_stress |
| SIM_GOLD_A | 3 | 0.08 | 0.09 | -1.4% | 0.01 | 0.16 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, survives_stress |

## momentum_roc → **REJECTED** (bestanden auf 0% der Symbole)

| Symbol | OOS-Trades | Sharpe | PF | MaxDD | DSR | Benchmark-Sharpe | Gates nicht bestanden |
|---|---|---|---|---|---|---|---|
| SIM_EQ_A | 6 | 0.71 | 1.43 | -2.1% | 0.33 | -0.16 | oos_trades, deflated_sharpe, monte_carlo |
| SIM_EQ_B | 17 | -0.32 | 0.47 | -4.1% | 0.00 | -0.30 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability |
| SIM_EQ_C | 4 | 0.27 | 0.05 | -2.9% | 0.05 | -0.05 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, parameter_stability |
| SIM_BOND_A | 2 | -0.46 | 0.00 | -0.5% | 0.00 | -0.67 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, parameter_stability, survives_stress |
| SIM_GOLD_A | 10 | 0.56 | 0.02 | -2.8% | 0.19 | 0.16 | oos_trades, profit_factor, deflated_sharpe, monte_carlo |

## meanrev_rsi → **REJECTED** (bestanden auf 0% der Symbole)

| Symbol | OOS-Trades | Sharpe | PF | MaxDD | DSR | Benchmark-Sharpe | Gates nicht bestanden |
|---|---|---|---|---|---|---|---|
| SIM_EQ_A | 36 | 0.90 | 2.96 | -0.6% | 0.54 | -0.16 | deflated_sharpe, parameter_stability |
| SIM_EQ_B | 29 | -0.27 | 0.68 | -2.0% | 0.00 | -0.30 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, parameter_stability, survives_stress |
| SIM_EQ_C | 18 | 0.27 | 2.34 | -0.6% | 0.04 | -0.05 | oos_trades, oos_sharpe, deflated_sharpe |
| SIM_BOND_A | 25 | -0.85 | 0.21 | -1.0% | 0.00 | -0.67 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability, survives_stress |
| SIM_GOLD_A | 39 | -0.20 | 0.73 | -0.9% | 0.00 | 0.16 | oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability |

## breakout_donchian → **REJECTED** (bestanden auf 0% der Symbole)

| Symbol | OOS-Trades | Sharpe | PF | MaxDD | DSR | Benchmark-Sharpe | Gates nicht bestanden |
|---|---|---|---|---|---|---|---|
| SIM_EQ_A | 12 | 0.42 | 0.00 | -2.8% | 0.10 | -0.16 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, parameter_stability |
| SIM_EQ_B | 17 | -0.37 | 0.39 | -6.7% | 0.00 | -0.30 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability |
| SIM_EQ_C | 10 | 0.35 | 1.69 | -3.9% | 0.07 | -0.05 | oos_trades, oos_sharpe, deflated_sharpe, monte_carlo, parameter_stability |
| SIM_BOND_A | 16 | -0.91 | 0.02 | -2.2% | 0.00 | -0.67 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability, survives_stress |
| SIM_GOLD_A | 15 | 0.37 | 1.07 | -2.6% | 0.08 | 0.16 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo |

## voltrend → **REJECTED** (bestanden auf 0% der Symbole)

| Symbol | OOS-Trades | Sharpe | PF | MaxDD | DSR | Benchmark-Sharpe | Gates nicht bestanden |
|---|---|---|---|---|---|---|---|
| SIM_EQ_A | 0 | 0.00 | 0.00 | 0.0% | 0.01 | -0.16 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, parameter_stability, survives_stress |
| SIM_EQ_B | 2 | -0.37 | 0.00 | -0.5% | 0.00 | -0.30 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability |
| SIM_EQ_C | 1 | -0.07 | 0.00 | -1.7% | 0.00 | -0.05 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability, survives_stress |
| SIM_BOND_A | 1 | -0.60 | 0.00 | -0.1% | 0.00 | -0.67 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, parameter_stability, survives_stress |
| SIM_GOLD_A | 1 | -0.51 | 0.00 | -0.2% | 0.00 | 0.16 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability, survives_stress |
