# Optimierungs-Iteration 2 — 2026-12-10

**Vorschlag / Forschung. Nichts verdrahtet, nichts in `ats/strategies/` geändert.** Alle Arbeit in
`ats/research/`. Echte Pipeline, echte Kraken-Daten (ab 2018-01-01), reale Kosten
(Maker-Einstieg 0.40 % / Taker-Ausstieg 0.80 %, Spread, Slippage, FX), **unveränderte** Promotion-Gates.

## 1. Ausgangspunkt (aus Iteration 1)

Iteration 1 hat gezeigt: das bindende Problem ist nicht die Breakout-Regel, sondern die
**Gebührenhürde** (~1.71 % pro Round-Trip) relativ zum durchschnittlichen Gewinn. Ein Filter
(Volatilitäts-Bestätigung) half nicht — er schnitt gute Trades mit weg.

## 2. Zwei Hebel — und warum nur einer ehrlich testbar ist

- **Kosten-Hebel (Maker-Only-Ausstieg):** verworfen aus Integritätsgründen. Der Ausstieg der
  Breakout-/Trendregeln ist ein **Stop-artiger** Ausstieg auf ein Donchian-Tief. Ein solcher Ausstieg
  muss als Taker (Market) gefüllt werden, sonst füllt die Limit-Order genau im Abwärts-Gap nicht.
  Einen garantierten Maker-Fill (0.40 % statt 0.80 %) anzunehmen würde das Kostenmodell beschönigen
  und gegen „Datenqualität vor Nettoprofit" verstoßen. Nicht getestet.
- **Haltedauer-Hebel (getestet):** ein langsamer Donchian-Breakout (55-Einstieg / 20-Ausstieg, die
  Turtle-„System 2") macht wenige, aber große Trades. Der Durchschnittsgewinn ist ein größeres
  Vielfaches der fixen Hürde → **Gebühren-Amortisation**. Vorab registriert mit dem ehrlichen Risiko:
  weniger Trades → `oos_trades`-Gate (≥30) scheitert vermutlich.

Umsetzung: `cand_breakout_slow` in `ats/research/candidate_strategies.py`, Grid 2 Varianten
(entry_n ∈ {40, 55}).

## 3. Ergebnis (ehrlich — Mechanismus bestätigt, Verdikt REJECTED)

| Symbol | Regel | OOS-Trades | Sharpe | PF | MaxDD | DSR | Ergebnis |
|---|---|--:|--:|--:|--:|--:|:--:|
| XBTUSD | `cand_breakout_fast` (Referenz) | 28 | 1.13 | 3.53 | −3.9 % | 0.65 | ❌ |
| XBTUSD | `cand_breakout_slow` | 17 | 0.94 | **4.80** | −4.6 % | 0.45 | ❌ |
| ETHUSD | `cand_breakout_fast` | 25 | 0.89 | 5.48 | −4.0 % | 0.41 | ❌ |
| ETHUSD | `cand_breakout_slow` | 17 | 0.61 | 5.38 | −8.9 % | 0.19 | ❌ |
| SOLUSD | `cand_breakout_fast` | 13 | 0.75 | 4.77 | −7.2 % | 0.13 | ❌ |
| SOLUSD | `cand_breakout_slow` | 10 | 0.88 | **5.41** | −10.0 % | 0.19 | ❌ |
| XRPUSD | `cand_breakout_fast` | 26 | 0.49 | 2.73 | −9.8 % | 0.11 | ❌ |
| XRPUSD | `cand_breakout_slow` | 21 | 0.22 | 1.70 | −13.7 % | 0.03 | ❌ |

**Teilbestätigung des Mechanismus:** Der langsame Breakout hat auf BTC und SOL die **höheren
Profit-Faktoren** (4.80 vs. 3.53; 5.41 vs. 4.77) — größere Gewinne pro Trade, die Gebühr wird also
tatsächlich besser amortisiert, genau wie die Hypothese vorhersagte.

**Aber Verdikt REJECTED, strukturell:** Die längere Haltedauer halbiert nahezu die Trade-Zahl
(BTC 28→17). Dadurch sinkt der deflationierte Sharpe (0.65→0.45) trotz des höheren Profit-Faktors —
mit so wenigen Trades lässt sich der Vorteil **nicht statistisch belegen**. Alle Symbole scheitern an
`oos_trades` (<30) und `deflated_sharpe`.

## 4. Champion-Challenger

Kein Kandidat (jetzt 7 geprüft) besteht die Gates ⇒ **flat** auf allen vier Symbolen, Champion `None`.

## 5. Schlussfolgerung über beide Iterationen

Zwei saubere Experimente grenzen das Problem jetzt präzise ein:

1. **Qualitätsfilter** (Iteration 1) → schneidet gute Trades weg, schlechter.
2. **Längere Haltedauer** (Iteration 2) → bessere Gewinngröße/PF, aber zu wenige Trades, um es zu
   beweisen.

Das bestätigt die harte, ehrliche Erkenntnis: **bei täglichen Daten und Kraken-Taker-Gebühren ist die
Obergrenze die Stichprobengröße pro Instrument**, nicht die Wahl der Regel. Ein einzelnes Instrument
auf Tagesbasis liefert über ~8 Jahre schlicht zu wenige unabhängige Trendbewegungen (10–28), um die
hohen Signifikanz-Gates (DSR ≥ 0.90, ≥30 OOS-Trades) zu passieren.

**Die Gates korrekt NICHT zu senken ist hier der eigentliche Gewinn:** sie verhindern, dass ein
zufällig gut aussehender, aber unbelegter Vorteil echtes Kapital riskiert. Kein Kandidat wird
aufgenommen; das System bleibt flat.

**Mögliche Iteration 3 (jeweils vorab zu registrieren, ehrlich zu testen):** die einzige legitime Art,
die Stichprobe zu vergrößern, ohne zu überanpassen, ist **mehr unabhängige Evidenz pro Regel** — z. B.
eine **gepoolte** Walk-Forward-Auswertung derselben Regel über mehrere Instrumente (ein Signal, mehr
Trades), sofern sich das sauber und ohne Verwässerung der Gates in die Pipeline einbauen lässt. Das
ändert nicht die Regel, sondern nur, wie viel Beleg wir pro Regel sammeln. Wird nur mit bestandenen
Gates verdrahtet.
