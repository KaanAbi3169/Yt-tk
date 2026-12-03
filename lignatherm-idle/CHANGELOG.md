# Änderungsprotokoll (V3-Abschnitt dieser Session)

- **Wirtschaft:** statische Rohstoffpreise (nicht mehr an Einnahmen gekoppelt), Lieferantenkredit als Verbindlichkeit, Buchhaltung (GuV/Bilanz), Kassenautomatik. Behebt das „verschwindende Geld“.
- **Speicherarchitektur:** versionierte Stände, 3 Slots, 3 rotierende Backups, JSON-Export/Import mit Prüfung, Wiederherstellung defekter Stände ohne stilles Überschreiben, sichtbare Speicherfehler, erweitertes Titelmenü.
- **Zeitsystem:** fester Simulationsschritt (0,1 s) unabhängig von Bildrate/Energiesparmodus; Pause/2×/4× wirken auf Simulation und Spieluhr; kein Offline-Verdienst.
- **Fertigwarenlager & Abhol-LKW:** Reservierung je Auftrag, Teillieferung (50 %), Zahlung bei Abholung, Lagerkapazität blockiert Produktion, Restware-Notverkauf.
- **Chargenqualität:** Charge je Auftrag (C-n), Qualitätsschnitt über die Produktionszeit, Reklamation an Charge, Chargenprotokoll.
- **Leitwarte/Forschung:** Live-Verläufe (10 min), grafischer Forschungsbaum (SVG) mit Listenansicht.
- **UI:** Netto-HUD, Sheet-Größen (kompakt/mittel/groß), ✕-Knopf, Safe-Area links/rechts, Kamera speichern/laden, Innenansicht (Dächer aus).
- **Grafik:** Grafikstil Modern/Klassisch (Rippen als Bump, Kontaktschatten, Entsättigung), Annahmehalle mit Absaugfilter, Energiezentrale (Schiefer + Akzentbänder), Refiner-Schalldämmhaube.
- **Tests:** Logik (40+ Fälle), Smoke (25+), Fuzz, Routen, Wirtschafts-Bot; mehrere zuvor unzuverlässige Smoke-Tests deterministisch gemacht.
- **Doku:** PROJEKT.md (maßgeblich, mit Status), NEXT_STEPS.md, CLAUDE.md.
