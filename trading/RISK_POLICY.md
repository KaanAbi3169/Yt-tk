# Risikopolitik

**Status: VORSCHLAG – NICHT GENEHMIGT. Live-Trading ist deaktiviert.**

Massgeblich ist ausschliesslich `configs/risk_policy.toml`. Dieses Dokument erklärt die Werte.

## Vorgeschlagene Werte (konservativ)
| Parameter | Vorschlag | Begründung |
|---|---|---|
| Startkapital / Maximalkapital | 10'000 / 10'000 CHF | Platzhalter – **vom Eigentümer festzulegen** |
| Cash-Reserve | 20 % | Liquiditätspuffer, nie investiert |
| Risiko pro Trade | 0.5 % | 20 Verluste in Folge ≈ –10 % |
| Max. Positionsgrösse | 10 % | Konzentrationsbegrenzung |
| Max. Order-Wert („Fat Finger") | 2'000 CHF | Citigroup-Lehre: harte Sperre |
| Tages-/Wochen-/Monatsverlust | 1.5 % / 3 % / 5 % | ⇒ PAUSED |
| Max. Drawdown | 10 % | ⇒ EMERGENCY_STOP |
| Verluste in Folge | 6 | ⇒ PAUSED + Analyse |
| Offene Positionen | 5 | Diversifikation |
| Brutto-Exposure | 80 % | |
| Anlageklassen | Aktien-ETF 80 %, Anleihen-ETF 50 %, Rohstoff-ETF 20 %, Krypto 0 % | |
| Hebel, Margin, Short, Derivate | verboten | auch im Code (`validate_policy`) |
| Ordertypen | nur Limit, max. 15 bp über Ask | keine unbegrenzten Marktorders |
| Spread / Liquidität | ≤ 25 bp / ≥ 5 Mio. Tagesumsatz / ≤ 1 % ADV | |
| Reinvestition | 50 % der realisierten **Netto**gewinne | Positionsgrössen wachsen nicht mit unrealisierten Gewinnen |
| KI-Budget | 3 CHF/Tag, 50 CHF/Monat | |
| Infrastruktur | 30 CHF/Monat | |

**Absolute Obergrenzen im Code** (`HARD_CEILINGS`, auch für genehmigte Politik): Risiko/Trade ≤ 2 %, Position ≤ 25 %, Tagesverlust ≤ 5 %, Drawdown ≤ 25 %, Exposure ≤ 100 %.

## Freigabeverfahren
1. Eigentümer passt `configs/risk_policy.toml` an.
2. `OWNER_APPROVAL_KEY` (≥ 16 zufällige Bytes) setzen – idealerweise nicht auf dem Handelsserver speichern.
3. `python -m ats.cli approve-risk --owner "<Name>"` – zeigt die Datei, verlangt Eingabe `GENEHMIGT`, schreibt eine HMAC-Signatur über den SHA-256 der Datei.
4. Jede spätere Änderung der Datei ⇒ Signatur ungültig ⇒ Live gesperrt.
5. Agenten dürfen Datei und Freigabe nicht schreiben (`.claude/settings.json`), das System kann Limits nie selbst erhöhen.

## Notfallplan
- Neue Positionen sofort blockiert (PAUSED / SAFE_MODE / EMERGENCY_STOP).
- **Keine Zwangsliquidation per Marktorder** (`liquidate_on_emergency = false`). Bestehende Positionen behalten Stop-Logik;
  Ausstiege nur als Limit-Orders (max. 15 bp unter Bid).
- EMERGENCY_STOP kann nur der Eigentümer aufheben (Dashboard/CLI, auditiert).

## Freigabekriterien für Strategien (objektiv, `PromotionCriteria`)
OOS-Trades ≥ 30 · OOS-Sharpe ≥ 0.5 · Profit Factor ≥ 1.2 · Max. Drawdown ≥ –15 % · Deflated-Sharpe-Wahrscheinlichkeit ≥ 0.90 ·
Monte-Carlo-Verlustwahrscheinlichkeit ≤ 25 % · risikobereinigt besser als Buy & Hold · Parameterstabilität (±20 %) ·
übersteht Stress (Kosten ×3, 2 Balken Latenz, 10 % Orderausfälle) · kein Look-Ahead ·
danach **≥ 20 Tage Shadow + ≥ 60 Tage Paper** · danach Eigentümerfreigabe für Live.
