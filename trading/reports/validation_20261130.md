# Strategie-Validierung 2026-11-30 09:30 UTC

Datenquelle: **BACKTEST** (kraken) – ECHTE Kraken-Kursdaten (offizielles Archiv + REST), Zeitraum ab 2018-01-01; Kosten: Maker-Einstieg 40.0 bp, Taker-Ausstieg 80.0 bp, Slippage, Spread, FX

Getestete Varianten gesamt (Selektions-Bias-Korrektur): 16 Parameter-Kombinationen × 4 Symbole

## trend_sma → **REJECTED** (bestanden auf 0% der Symbole)

| Symbol | OOS-Trades | Sharpe | PF | MaxDD | DSR | Benchmark-Sharpe | Gates nicht bestanden |
|---|---|---|---|---|---|---|---|
| XBTUSD | 4 | 1.11 | 0.61 | -1.3% | 0.64 | 0.99 | oos_trades, profit_factor, deflated_sharpe, monte_carlo |
| ETHUSD | 2 | 0.15 | 0.00 | -3.7% | 0.02 | 1.05 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj |
| SOLUSD | 3 | 0.78 | 0.00 | -8.7% | 0.15 | 1.03 | oos_trades, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability |
| XRPUSD | 5 | 0.14 | 0.00 | -5.8% | 0.02 | 0.86 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability |

## momentum_roc → **REJECTED** (bestanden auf 0% der Symbole)

| Symbol | OOS-Trades | Sharpe | PF | MaxDD | DSR | Benchmark-Sharpe | Gates nicht bestanden |
|---|---|---|---|---|---|---|---|
| XBTUSD | 16 | 0.94 | 0.83 | -2.2% | 0.47 | 0.99 | oos_trades, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj |
| ETHUSD | 13 | 0.51 | 0.83 | -13.2% | 0.14 | 1.05 | oos_trades, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj |
| SOLUSD | 10 | 0.82 | 5.38 | -4.4% | 0.16 | 1.03 | oos_trades, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability |
| XRPUSD | 13 | 0.24 | 0.32 | -10.6% | 0.04 | 0.86 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj |

## meanrev_rsi → **REJECTED** (bestanden auf 0% der Symbole)

| Symbol | OOS-Trades | Sharpe | PF | MaxDD | DSR | Benchmark-Sharpe | Gates nicht bestanden |
|---|---|---|---|---|---|---|---|
| XBTUSD | 49 | -0.83 | 0.31 | -4.2% | 0.00 | 0.99 | oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability, survives_stress |
| ETHUSD | 49 | 0.10 | 1.13 | -1.6% | 0.02 | 1.05 | oos_sharpe, profit_factor, deflated_sharpe, beats_benchmark_risk_adj, parameter_stability, survives_stress |
| SOLUSD | 18 | -0.94 | 0.31 | -3.1% | 0.00 | 1.03 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability |
| XRPUSD | 46 | -0.32 | 0.65 | -2.5% | 0.00 | 0.86 | oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability, survives_stress |

## breakout_donchian → **REJECTED** (bestanden auf 0% der Symbole)

| Symbol | OOS-Trades | Sharpe | PF | MaxDD | DSR | Benchmark-Sharpe | Gates nicht bestanden |
|---|---|---|---|---|---|---|---|
| XBTUSD | 14 | 0.75 | 0.33 | -7.7% | 0.29 | 0.99 | oos_trades, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj |
| ETHUSD | 11 | 0.77 | 3.86 | -12.8% | 0.33 | 1.05 | oos_trades, deflated_sharpe, beats_benchmark_risk_adj |
| SOLUSD | 9 | 0.94 | 7.17 | -7.7% | 0.23 | 1.03 | oos_trades, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability |
| XRPUSD | 17 | 0.13 | 0.41 | -11.3% | 0.02 | 0.86 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj |

## voltrend → **REJECTED** (bestanden auf 0% der Symbole)

| Symbol | OOS-Trades | Sharpe | PF | MaxDD | DSR | Benchmark-Sharpe | Gates nicht bestanden |
|---|---|---|---|---|---|---|---|
| XBTUSD | 5 | 0.58 | 0.90 | -1.1% | 0.16 | 0.99 | oos_trades, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj |
| ETHUSD | 1 | -0.35 | 0.00 | -0.2% | 0.00 | 1.05 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability, survives_stress |
| SOLUSD | 2 | 0.93 | 319.10 | -9.5% | 0.22 | 1.03 | oos_trades, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability, survives_stress |
| XRPUSD | 7 | -0.21 | 0.22 | -2.8% | 0.00 | 0.86 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability, survives_stress |
