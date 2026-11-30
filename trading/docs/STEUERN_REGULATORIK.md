# Steuern & Regulierung – Kanton Schwyz, Schweiz (Stand 30.11.2026)

> **Keine Steuerberatung.** Diese Seite fasst offizielle Quellen zusammen und zeigt offene Fragen.
> Eine verbindliche Einstufung kann nur die Steuerverwaltung (z. B. per Steuerruling) oder eine Fachperson vornehmen.

## 1. Was offizielle Quellen sagen (geprüft)

| Thema | Aussage | Quelle (geprüft) |
|---|---|---|
| Kursgewinne im Privatvermögen | Gewinne aus Kryptowährungen sind „normalerweise steuerfrei, weil sie zum privaten Vermögen gehören“; Verluste deshalb nicht abziehbar | [Kanton Schwyz, Steuerwissen – Hinweise zu Kryptowährungen](https://www.sz.ch/verwaltung/finanzdepartement/steuerverwaltung/privatpersonen/steuerwissen.html/8756-8758-8802-10332-10354-13197-13431) |
| Bundesebene | Gewinne/Verluste aus Zahlungs-Token im Privatvermögen sind „grundsätzlich steuerfreie Kapitalgewinne oder nicht abzugsfähige Kapitalverluste“ | [ESTV-Arbeitspapier Kryptowährungen](https://www.estv.admin.ch/de/kryptowaehrungen-besteuerung) |
| Gewerbsmässigkeit | „Je nach Art, Umfang und Finanzierung der Transaktionen“ liegt selbständige Erwerbstätigkeit vor. Dann sind Gewinne einkommenssteuerpflichtig und verbuchte Verluste abzugsfähig. Die Kriterien des **Kreisschreibens Nr. 36 vom 27.7.2012** gelten **analog** | ESTV-Arbeitspapier, Fussnote 7 |
| Vermögenssteuer | Krypto unterliegt der Vermögenssteuer und wird zum Verkehrswert am Ende der Steuerperiode deklariert. Die ESTV-Kurslisten enthalten die gängigsten Kryptowährungen | Kanton Schwyz; ESTV-Arbeitspapier Ziff. 2.2.1 |
| Fehlender Kurs | Ohne ermittelbaren Kurs gilt der ursprüngliche Kaufpreis in CHF | ESTV-Arbeitspapier Ziff. 2.2.1 |
| Staking | Erträge aus Staking, Validator- oder Nominator-Tätigkeit müssen deklariert werden (das System betreibt **kein** Staking) | Kanton Schwyz |

## 2. KS Nr. 36 – Kriterien („Safe Haven“)

⚠️ **Nicht im Volltext geprüft.** Das Original war auf der neuen ESTV-Website nicht auffindbar, und die kantonalen Kopien waren aus dieser Umgebung nicht erreichbar. Die folgenden Werte stammen aus Sekundärquellen (Suchergebnisse zur Fassung 2012). Bitte vor einer Entscheidung am Original prüfen.

Sind **alle** Kriterien kumulativ erfüllt, liegt nach KS 36 grundsätzlich private Vermögensverwaltung vor. Ist eines nicht erfüllt, ist Gewerbsmässigkeit **nicht automatisch** gegeben; dann wird nach allen Umständen beurteilt.
1. Haltedauer der verkauften Titel mindestens **6 Monate**. Eine ältere Fassung von 2005 nannte 1 Jahr.
2. Transaktionsvolumen pro Jahr (Käufe + Verkäufe) höchstens das **5-fache** des Anfangsbestands.
3. Kapitalgewinne höchstens **50 %** des steuerbaren Einkommens.
4. **Keine Fremdfinanzierung**, oder Erträge decken die Schuldzinsen.
5. **Derivate** nur zur Absicherung eigener Positionen.

### Was das für dieses System bedeutet
- **Erfüllt durch Technik:** kein Hebel, keine Margin, keine Derivate (Kriterien 4 und 5).
- **Kritisch:** Ein **automatisiertes System mit kurzen Haltedauern und hohem Umsatz** kann die Kriterien 1 und 2 verletzen. Die aktuellen Tagesstrategien halten Positionen oft nur Tage bis Wochen. Mit 1'000 CHF Kapital wäre das 5-fache Volumen (5'000 CHF) schon nach wenigen Dutzend Trades überschritten.
- **Ungeklärt:** Ob die Automatisierung an sich ein Indiz für Gewerbsmässigkeit ist, ist in den geprüften Quellen nicht geregelt. → Frage an die Steuerverwaltung Schwyz bzw. eine Fachperson.
- Wird Gewerbsmässigkeit angenommen, kommen u. a. Einkommenssteuer, AHV-Beiträge auf dem Gewinn und Buchführungspflichten hinzu. Diese Folgen sind hier nicht weiter ausgeführt (fachlich klären).

Das System berechnet die Indikatoren jährlich (`python -m ats.cli tax export --year 2026 --start-portfolio <CHF>`) → `reports/tax/<Jahr>/ks36_indicators_<Jahr>.md`. Das Einkommenskriterium bleibt dabei „unbekannt“, weil das System dein Einkommen nicht kennt.

## 3. Dokumentationspflichten & Export
Der Export erzeugt pro Jahr:
- `transactions_<Jahr>.csv`: jede Ausführung mit Datum (Zürich), Paar, Menge, Preis, Währung, verwendetem USD/CHF-Kurs, Bruttowert in CHF, Gebühr in CHF, Anschaffungswert (Durchschnittskosten inkl. Gebühren), realisiertem Gewinn/Verlust in CHF, Haltedauer (FIFO) sowie Order- und Ausführungs-ID.
- `holdings_31-12-<Jahr>.csv`: Bestände per 31.12. (23:59 Zürich) mit indikativem CHF-Wert. **Massgeblich für die Steuererklärung ist die ESTV-Kursliste** ([ictax.admin.ch](https://www.ictax.admin.ch)).
- `ks36_indicators_<Jahr>.md`.

Aufbewahrung: Belege und Kontoauszüge von Kraken (Ledger/Trades-Export im Kraken-Konto) **zusätzlich** zum System-Export aufbewahren. Die Aufbewahrungsdauer bitte mit der Steuerverwaltung oder einer Fachperson klären.
Paper-Trading-Transaktionen sind mit `herkunft = PAPER` gekennzeichnet und **steuerlich irrelevant**.

## 4. Regulierung & Brokerbedingungen
- **Eigenhandel** mit eigenem Geld braucht nach allgemeinem Verständnis keine FINMA-Bewilligung. Nicht juristisch geprüft.
- **Kraken-Nutzungsbedingungen** ([kraken.com/legal](https://www.kraken.com/legal)): Vor Live-Betrieb selbst prüfen, ob automatisierter API-Handel für dein Konto bzw. deine Jurisdiktion erlaubt ist und welche Kraken-Gesellschaft dein Vertragspartner ist. Das konnte ich nicht verifizieren.
- **API-Schlüssel**: nur die Rechte „Query Funds“, „Query Open/Closed Orders & Trades“ und „Create & Modify Orders“ vergeben. **Keine Auszahlungsrechte** („Withdraw Funds“). Wenn möglich IP-Whitelist setzen. Rechte siehe [Kraken API key permissions](https://docs.kraken.com/exchange/guides/rest/api-keys).
- **Marktmissbrauch**: Das System erzeugt keine Wash-Trades. Self-Trade-Prevention ist bei Kraken Standard (`stptype=cancel-newest`).
- **Datenschutz/Steuern Ausland**: Kraken meldet ggf. unter dem Krypto-Meldestandard (CARF) an Steuerbehörden. Status für die Schweiz bitte selbst prüfen (nicht verifiziert).

## 5. Offene Fragen für Fachperson / Steuerverwaltung Schwyz
1. Wird ein automatisiertes Handelssystem mit kurzer Haltedauer als gewerbsmässig eingestuft, auch wenn kein Fremdkapital und keine Derivate eingesetzt werden?
2. Ist ein Steuerruling vor dem Live-Betrieb sinnvoll?
3. Welche Bewertungsmethode (Durchschnittskosten vs. FIFO) wäre im Fall der Gewerbsmässigkeit zu verwenden?
4. Sind Handelsgebühren im Privatvermögen relevant (steuerlich in der Regel nicht abziehbar, weil Gewinne steuerfrei sind)?
