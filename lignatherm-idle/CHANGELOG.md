## Grundflächen (Dezember 2026)
- Energieanlage belegt 1×2 Felder, Verpackung und Fertigwarenlager 2×1. Die gelbe Fläche liegt auf dem Boden und als Vorschau am nächsten Bau. Ist der Nachbar in einem alten Stand belegt, bleibt die Anlage auf einem Feld.

## Vertrieb und Leitwarte (Dezember 2026)
- Ein Ruckler von 1,5 s wird bei 4× vollständig nachgeholt (vorher brach das bei 4 s Simulationszeit ab).
- Hackschnitzel-Verkäufer und Fertigwarenverkauf sind ein Vertrieb: dieselbe Stufe verkürzt die Abholung, Auto-Verkauf holt Lagerware früher. Der Lagererlös bleibt der einbehaltene Wert.
- Leitwarte: Anlagen-Schaltbild der Prozesskette. Schalter „Analyse auf der Karte“ zeigt je Anlage Name, Auslastung und Zustand.

## Lager, Abholung, Labor (Dezember 2026)
- Freie Lagerware: 18 % der Produktion ohne Auftrag liegen im Fertigwarenlager. Der Verkauf (Knopf oder LKW) zahlt genau den Betrag, der der Kasse entzogen wurde.
- Sichtbare Abhol-LKW für Aufträge und für freie Ware (Oststraße, dann südlich am Lager). Paletten zeigen reservierte und freie Ware.
- Laborgebäude westlich vom Büro, wächst mit der Laborstufe. Reklamationen von Lagerverkäufen hängen an der Charge (Durchschnitt), nicht am Momentwert.
- Keine Messung auf einem iPhone.

## Asset-Offensive (Dezember 2026)
- Arbeiter: Quaternius Base Characters + Universal Animation Library (CC0) → `models/worker.glb`, Rollenfärbung nach Materialnamen.
- Fahrzeuge/Props/Gebäude als GLB eingebunden (LKW, Radlader, Gabelstapler, Lagerecke, Pförtnerhaus, Trafohäuser); Wasserturm und Bürogebäude selbst modelliert.
- Shader: Rost/Öl/Staub an Metall; leere Bauflächen als ruhiger Schotter; Büsche und Baumgruppen am Süd-/Westrand.
- Fixes: ein Radlader ohne Sprung-Drehung, Kofferauflieger kippt nicht mehr (Rütteln beim Abladen).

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
