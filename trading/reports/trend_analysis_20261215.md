# Trend-Analyse Kraken-Spot, Stand 15.12.2026

Beschreibung des Marktzustands, keine Kauf- oder Verkaufsempfehlung.
Datenbasis: öffentliche Kraken-Tagesdaten (1440 Minuten), Schlusskurs 15.12.2026.
Die Daten wurden über die Kraken-REST-API nachgeladen (76 neue Tageskerzen je Paar).
Die Dateien liegen lokal unter `trading/data/kraken/ohlcvt/*_1440_refreshed.csv` und sind nicht im Repo.

## Kennzahlen

| | BTC (XBTUSD) | ETH (ETHUSD) | SOL (SOLUSD) | XRP (XRPUSD) |
|---|---|---|---|---|
| Schluss 15.12. | 44.238,60 $ | 1.378,99 $ | 54,83 $ | 0,7404 $ |
| 7 Tage | −6,4 % | −3,4 % | −8,1 % | −6,1 % |
| 30 Tage | −32,3 % | −24,8 % | −24,6 % | −24,0 % |
| 90 Tage | −41,9 % | −42,9 % | −44,4 % | −43,0 % |
| 365 Tage | −48,8 % | −53,5 % | −57,1 % | −61,0 % |
| vs. SMA 20 | −14,0 % | −9,2 % | −13,3 % | −11,2 % |
| vs. SMA 50 | −29,7 % | −24,2 % | −27,0 % | −25,0 % |
| vs. SMA 200 | −36,3 % | −32,7 % | −36,0 % | −37,1 % |
| Abstand zum 52-Wochen-Hoch | −54,4 % | −58,9 % | −62,6 % | −68,5 % |
| Volatilität 30 Tage (annualisiert) | ca. 82 % | ca. 72 % | ca. 80 % | ca. 69 % |
| 20-Tage-Hoch überschritten | nein | nein | nein | nein |
| 10-Tage-Tief unterschritten | nein | nein | ja | nein |

## Beschreibung

- Alle vier Paare liegen unter SMA 20, SMA 50 und SMA 200. Die Durchschnitte sind in bärischer Reihenfolge.
- Die Abwärtsbewegung hat sich über 90 Tage verstärkt und nicht abgeschwächt.
- SOL hat am 15.12. sein 10-Tage-Tief unterschritten. Der Schlusskurs entspricht dem 52-Wochen-Tief.
- Kein Paar zeigt aktuell einen Ausbruch über das 20-Tage-Hoch.
- Die Schwankungen sind hoch. Die Positionsgrösse bestimmt das Risiko stark.

## Einordnung

- Der Trend beschreibt die Vergangenheit. Er sagt nichts darüber aus, ob er anhält oder dreht.
- Die Trendfolge-Regel (20-Tage-Ausbruch, 10-Tage-Ausstieg, Tagesbasis) hat im TEXT TO QUANT-Lauf auf BTC (Note F, 24/100, +4,07 %, 18 Trades) und ETH (Note F, 14/100, −3,81 %, 19 Trades) keine belastbare Kante gezeigt. Der 4h-BTC-Lauf (Note F, 8/100, −40,81 %, 103 Trades) ist schlechter.
- Ein Tipp aus sozialen Netzwerken ist nicht überprüfbar. Dazu wird hier keine Empfehlung gegeben.
- Synthetische Daten: keine. Alle Zahlen stammen aus Kraken-Schlusskursen.
