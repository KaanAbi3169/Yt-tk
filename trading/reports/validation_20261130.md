# Strategie-Validierung 2026-11-30 11:31 UTC

Datenquelle: **BACKTEST** (kraken) – ECHTE Kraken-Kursdaten (offizielles Archiv + REST), Zeitraum ab 2018-01-01; Kosten: Maker-Einstieg 40.0 bp, Taker-Ausstieg 80.0 bp, Slippage, Spread, FX

Getestete Varianten gesamt (Selektions-Bias-Korrektur): 16 Parameter-Kombinationen × 4 Symbole

## trend_sma → **REJECTED** (bestanden auf 0% der Symbole)

| Symbol | OOS-Trades | Sharpe | PF | MaxDD | DSR | Benchmark-Sharpe | Gates nicht bestanden |
|---|---|---|---|---|---|---|---|
| XBTUSD | 7 | 1.08 | 6.94 | -1.3% | 0.61 | 0.99 | oos_trades, deflated_sharpe, monte_carlo |
| ETHUSD | 5 | 0.10 | 1.60 | -2.7% | 0.02 | 1.05 | oos_trades, oos_sharpe, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj |
| SOLUSD | 4 | 0.77 | 14.38 | -8.7% | 0.15 | 1.03 | oos_trades, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability |
| XRPUSD | 6 | 0.27 | 2.06 | -3.1% | 0.04 | 0.86 | oos_trades, oos_sharpe, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability |

## momentum_roc → **REJECTED** (bestanden auf 0% der Symbole)

| Symbol | OOS-Trades | Sharpe | PF | MaxDD | DSR | Benchmark-Sharpe | Gates nicht bestanden |
|---|---|---|---|---|---|---|---|
| XBTUSD | 19 | 0.91 | 4.22 | -2.2% | 0.44 | 0.99 | oos_trades, deflated_sharpe, beats_benchmark_risk_adj |
| ETHUSD | 16 | 0.45 | 2.34 | -3.0% | 0.10 | 1.05 | oos_trades, oos_sharpe, deflated_sharpe, beats_benchmark_risk_adj |
| SOLUSD | 10 | 0.82 | 5.41 | -4.4% | 0.16 | 1.03 | oos_trades, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability |
| XRPUSD | 15 | 0.39 | 3.44 | -8.2% | 0.08 | 0.86 | oos_trades, oos_sharpe, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj |

## meanrev_rsi → **REJECTED** (bestanden auf 0% der Symbole)

| Symbol | OOS-Trades | Sharpe | PF | MaxDD | DSR | Benchmark-Sharpe | Gates nicht bestanden |
|---|---|---|---|---|---|---|---|
| XBTUSD | 49 | -0.83 | 0.31 | -4.2% | 0.00 | 0.99 | oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability, survives_stress |
| ETHUSD | 50 | 0.07 | 1.09 | -1.7% | 0.01 | 1.05 | oos_sharpe, profit_factor, deflated_sharpe, beats_benchmark_risk_adj, parameter_stability, survives_stress |
| SOLUSD | 19 | -0.96 | 0.31 | -3.2% | 0.00 | 1.03 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability |
| XRPUSD | 46 | -0.32 | 0.65 | -2.5% | 0.00 | 0.86 | oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability, survives_stress |

## breakout_donchian → **REJECTED** (bestanden auf 0% der Symbole)

| Symbol | OOS-Trades | Sharpe | PF | MaxDD | DSR | Benchmark-Sharpe | Gates nicht bestanden |
|---|---|---|---|---|---|---|---|
| XBTUSD | 21 | 0.76 | 3.05 | -3.8% | 0.31 | 0.99 | oos_trades, deflated_sharpe, beats_benchmark_risk_adj |
| ETHUSD | 17 | 0.66 | 5.87 | -7.4% | 0.24 | 1.05 | oos_trades, deflated_sharpe, beats_benchmark_risk_adj |
| SOLUSD | 9 | 0.94 | 7.15 | -7.7% | 0.23 | 1.03 | oos_trades, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability |
| XRPUSD | 19 | 0.16 | 1.54 | -11.3% | 0.02 | 0.86 | oos_trades, oos_sharpe, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj |

## voltrend → **REJECTED** (bestanden auf 0% der Symbole)

| Symbol | OOS-Trades | Sharpe | PF | MaxDD | DSR | Benchmark-Sharpe | Gates nicht bestanden |
|---|---|---|---|---|---|---|---|
| XBTUSD | 6 | 0.56 | 4.82 | -1.1% | 0.15 | 0.99 | oos_trades, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj |
| ETHUSD | 1 | -0.35 | 0.00 | -0.2% | 0.00 | 1.05 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability, survives_stress |
| SOLUSD | 2 | 0.93 | 319.10 | -9.5% | 0.22 | 1.03 | oos_trades, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability, survives_stress |
| XRPUSD | 7 | -0.21 | 0.22 | -2.8% | 0.00 | 0.86 | oos_trades, oos_sharpe, profit_factor, deflated_sharpe, monte_carlo, beats_benchmark_risk_adj, parameter_stability, survives_stress |
