# Optimierungs-Iteration 3 — VORSCHLAG zur Eigentümerfreigabe (gepoolte Multi-Instrument-Evidenz)

**Status: Vorschlag auf Branch `claude/optimization-iteration-3-pooled`. Keine Gate-Änderung, keine
Verdrahtung, keine geschützten Pfade berührt.** Die Gates in `ats/backtesting/validation.py` bleiben
unverändert. Ob gepoolte Evidenz überhaupt zählen darf, ist eine **Entscheidung des Eigentümers**.

## Was getestet wurde

Dieselbe Regel auf allen vier Kraken-Paaren (XBTUSD, ETHUSD, SOLUSD, XRPUSD), je mit echtem
Walk-Forward und realen Kosten, dann die OOS-Ergebnisse gepoolt
(`ats/research/pooled_diagnostic.py`, Bericht `reports/optimization_iteration_3_pooled_20261210.md`).

| Regel | Trades gepoolt | Pooled Sharpe (Gleichgewicht) | Pooled PF | mittl. Korrelation | DSR naiv | DSR effektiv |
|---|--:|--:|--:|--:|--:|--:|
| cand_breakout_fast | 92 | 1.07 | 3.77 | 0.29 | 0.70 (ungültig) | **0.41** |
| cand_breakout_slow | 65 | 0.81 | 3.70 | 0.33 | 0.44 (ungültig) | **0.23** |

## Was das zeigt

1. **Die Trade-Zahl ist kein Hindernis mehr.** Gepoolt erreichen beide Regeln das `oos_trades`-Gate
   (≥ 30) deutlich (92 bzw. 65). Das Problem war also die Stichprobe pro Instrument, genau wie vermutet.
2. **Der naive gepoolte DSR täuscht.** Die vier Coins sind mit Korrelation ~0.3 gekoppelt. Tägliche
   Renditen als unabhängig zu zählen, blähte die Stichprobe auf 2357 Beobachtungen auf; effektiv sind
   es nur ~1256 (bzw. ~1176). Der korrigierte DSR liegt bei **0.41** und **0.23** — beide weit unter
   dem Gate von **0.90**.
3. **Auch die korrigierte Rechnung besteht das DSR-Gate nicht.** Der Sharpe ist nach Mehrfachtest-
   Korrektur (42 Varianten) nicht belastbar genug. Die Regel bleibt REJECTED.

## Freigabe-Entscheidung für den Eigentümer (nicht getroffen)

Der Vorschlag wäre, gepoolte Trades **nur für das `oos_trades`-Gate** zählen zu lassen, das
`deflated_sharpe`-Gate aber auf dem **effektiven** (korrelationskorrigierten) Stichprobenumfang zu
belassen. Das ist eine Gate-Änderung und braucht:
- Eigentümerfreigabe,
- unabhängige QA-Prüfung (`independent-qa`),
- einen Test, der beweist, dass der naive Pool-DSR **nie** zum Bestehen führt.

**Empfehlung: nicht freigeben, solange kein Kandidat den effektiven DSR ≥ 0.90 erreicht.** Die
Diagnose selbst ist sicher und kann bleiben; sie lässt die Gates unberührt.

## Ehrliche Einordnung

- Keine der Regeln handelt. Champion-Challenger bleibt **flat**.
- Die Korrelation zwischen Krypto-Assets macht „mehr Coins“ zu einem schwachen Hebel für unabhängige
  Evidenz. Mehr Evidenz braucht entweder längere Historie oder andere, weniger korrelierte Signale.
