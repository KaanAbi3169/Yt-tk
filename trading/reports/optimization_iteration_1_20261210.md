# Optimierungs-Iteration 1 — 2026-12-10

**Vorschlag / Forschung. Nichts verdrahtet, nichts in `ats/strategies/` geändert.** Alle Arbeit in
`ats/research/`. Validierung mit der **echten** Pipeline auf **echten** Kraken-Daten (ab 2018-01-01),
realen Kosten (Maker-Einstieg 0.40 % / Taker-Ausstieg 0.80 %, Spread, Slippage, FX) und **denselben**
Promotion-Gates wie in der Produktion. Kein einzelner Verlust hat eine Strategie verändert.

## 1. Analyse (Ausgangslage)

Aus `candidate_strategies_20261201.md`: Einziger Kandidat mit echtem Signalprofil war
`cand_breakout_fast` auf **XBTUSD** — OOS Sharpe 1.13, Profit-Faktor 3.53, MaxDD −3.9 %, aber nur
**28 OOS-Trades** (Gate: ≥30) und **DSR 0.68** (Gate: ≥0.90). Beide offenen Gates hängen an der
**Qualität bzw. Menge pro Trade**: der deflationierte Sharpe steigt bei gleichem Sharpe mit mehr
Trades, und Fehlausbrüche drücken beide Kennzahlen.

## 2. Hypothese (vorab registriert)

Breakout-Systeme verlieren an **Fehlausbrüchen** in ruhiger/choppiger Tape. Ein literaturgestützter,
nicht an einen Einzelverlust angepasster Filter: den Donchian-Ausbruch nur dann handeln, wenn die
**Volatilität expandiert** (heutiger ATR über seiner eigenen 50-Tage-Basislinie). Erwartung:
bessere Qualität pro Trade → höherer Sharpe/DSR. Risiko: der Filter senkt die Trade-Zahl und
verschärft damit das `oos_trades`-Gate — das wäre ein **gültiges, ehrliches** Negativergebnis.

Umsetzung: neuer Kandidat `cand_breakout_confirmed` in `ats/research/candidate_strategies.py`
(Grid klein gehalten — 2 Varianten —, damit die Mehrfachtest-Korrektur der übrigen Kandidaten nicht
künstlich steigt). Look-ahead-Sicherheit durch `tests/test_candidate_strategies.py` geprüft.

## 3. Ergebnis (ehrlich — Hypothese WIDERLEGT)

| Symbol | Regel | OOS-Trades | Sharpe | PF | MaxDD | DSR | Ergebnis |
|---|---|--:|--:|--:|--:|--:|:--:|
| XBTUSD | `cand_breakout_fast` (Referenz) | 28 | 1.13 | 3.53 | −3.9 % | 0.66 | ❌ |
| XBTUSD | `cand_breakout_confirmed` | 20 | 0.81 | 3.29 | −3.0 % | 0.35 | ❌ |
| ETHUSD | `cand_breakout_fast` | 25 | 0.89 | 5.48 | −4.0 % | 0.42 | ❌ |
| ETHUSD | `cand_breakout_confirmed` | 21 | 0.48 | 2.69 | −3.2 % | 0.12 | ❌ |
| SOLUSD | `cand_breakout_fast` | 13 | 0.75 | 4.77 | −7.2 % | 0.14 | ❌ |
| SOLUSD | `cand_breakout_confirmed` | 9 | 0.73 | 5.79 | −7.9 % | 0.13 | ❌ |
| XRPUSD | `cand_breakout_fast` | 26 | 0.49 | 2.73 | −9.8 % | 0.11 | ❌ |
| XRPUSD | `cand_breakout_confirmed` | 18 | 0.51 | 3.69 | −8.3 % | 0.12 | ❌ |

Der ATR-Expansions-Filter **verschlechtert** das Profil auf jedem Symbol: er senkt die Trade-Zahl
(BTC 28→20) *und* den Sharpe (BTC 1.13→0.81) und DSR (0.66→0.35). Er schneidet also nicht nur
Fehlausbrüche, sondern auch gute Ausbrüche weg. Die Hypothese „Volatilitäts-Bestätigung hebt die
Qualität pro Trade" ist damit **falsifiziert**.

(Der DSR von `cand_breakout_fast` sinkt gegenüber dem 01.12.-Report leicht 0.68→0.66, weil die zwei
zusätzlichen Grid-Varianten die globale Mehrfachtest-Korrektur minimal erhöhen — erwartet und ehrlich.)

## 4. Champion-Challenger

Kein Kandidat besteht die Gates ⇒ Entscheidung **flat** (nicht handeln), Champion bleibt `None`.
Das ist das korrekte Verhalten: eine Strategie ohne belegten Vorteil nach Kosten darf nicht handeln.

## 5. Schlussfolgerung & nächster Hebel

- `cand_breakout_confirmed` wird **nicht** aufgenommen (strikt schlechter als `cand_breakout_fast`).
- Der schlichte schnelle Breakout auf BTC bleibt der aussichtsreichste Ansatz, scheitert aber weiter
  an Stichprobengröße und DSR. Das bindende Problem ist nicht die Regel, sondern **zu wenige
  unabhängige Trades pro Instrument** bei täglichen Daten und die hohe Taker-Gebühr.
- Kandidaten für Iteration 2 (jeweils vorab zu registrieren, ehrlich zu testen): (a) **Kosten-Hebel** —
  Maker-Only-Ausstieg statt Taker (senkt die Round-Trip-Hürde von ~1.71 %), falls im Research-Kostenmodell
  sauber abbildbar; (b) **längere Haltedauer** (Turtle-artig, Donchian-55/20), die die Gebühr über
  größere Bewegungen amortisiert — mit der Einschränkung, dass dies das `oos_trades`-Gate zusätzlich
  belastet. Keiner dieser Hebel wird ohne bestandene Gates verdrahtet.
