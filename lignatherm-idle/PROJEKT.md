# Projektdokumentation – Lignatherm Werk (Stand dieser Session)

## Architektur
Eine Datei `index.html` (gebaut mit `python3 build.py`) aus: `src/game.js` (Logik, Wirtschaft, Logistik), `src/world1.js` (Renderer, Baukasten), `src/kit.js` (Bauteile), `src/world1b.js` (Gelände), `src/world2.js` (Anlagenmodelle, 7 Ausbaustufen), `src/world3.js` (Szene, Fahrzeuge, Kamera, Qualität), `src/ui.js` (HUD, Menüs, Speichern), `style.css`, `tests/smoke.js`. Three.js r128 (MIT) liegt in `vendor/`.
Spielstand: `localStorage` `lignatherm_idle_v4`. Interne Typ-ID `evojet` bleibt (Anzeigename „Beleimungsaggregat“), damit alte Spielstände laden.

## Umgesetzt
- 13 Anlagentypen mit Bauzeit, Level, Level-Grenzen/Modernisierung, Mitarbeitern (Bonus +25 %), Störungen, frei platzierbaren Zusatzmaschinen im 30-Felder-Raster.
- Kasse mit Füllkreis, kein Offline-Verdienst, Titelbildschirm, Hilfe-Button, Spielgeschwindigkeit 1×/2×/4×/Pause.
- Silos Hackschnitzel & Brennstoff mit Niveau (Stopp unter 10 %, Wiederanlauf ab 25 %), LKW-Flotte (Volumen, Tempo, Fahrer, Parkplatz), Entlade-Ring, Parkplätze.
- Rohr-/Bandnetz zwischen Anlagen (Dampf, Blowline, Wasser, Förderband) mit laufenden Partikeln; Tag-Nacht; adaptive Grafikqualität.
- Forschung mit Wartezeit, Kundenaufträge mit Produktvarianten, Marktereignisse, Ziele, Prestige (Aktien).

## Diese Session behoben
- Brennstoff-Silo: Niveau und LKW-Upgrades erscheinen jetzt ab Bau der Brennstoff-Annahme (vorher erst mit Energieanlage); Niveau-Anzeige am Gebäude ergänzt; Logistik-Karte oben im Menü.
- „EVOjet“ überall in „Beleimungsaggregat“ umbenannt.
- Zufalls-/Smoke-Tests laufen fehlerfrei.

## Schritt 1 (Frühphase, erledigt)
- Hackschnitzel kosten Geld: Einkauf je Lieferung (Preis gekoppelt an Anlagenstufe, schwankt ±), Lieferantenkredit-Notfall (mind. 25 % der Ladung, damit keine Sackgasse), keine Zahlung für Überlauf.
- Handel im Annahme-Menü: Verkauf an Externe (Reserve 25 % bzw. 50 % mit Refiner bleibt für die Produktion), 5 Absatzmärkte, Verkäufer Stufe 0–20, Auto-Verkauf. Werk-Menü zeigt Materialkosten und Nettogewinn.
- Nicht umgesetzt: sichtbare Abhol-LKW externer Firmen, Verkauf von Fertigplatten über den Verkäufer.

## Schritt 2 (Leitwarte, erledigt)
- Betriebsmodi Eco/Normal/Volllast/Überlast (Leistung ×0,7–1,5, Energiekosten 5–30 % der Einnahmen, Störungshäufigkeit ×0,6–3).
- Leitwarte (Anlagen-Menü): Durchsatz, Einnahmen, Betriebskosten, Netto, regelbasierte Ursachenliste (Silo, Störungen, Engpass, Überangebot zwischen Stufen, LKW-Stau, Modus rechnet sich nicht), Silo/Logistik, Anlagenstatus. Dampfdruck/Feuerleistung sind aus der Auslastung abgeleitet (keine eigene Dampfsimulation).
- Werk-Menü: Energiekosten und Nettogewinn.

## Schritt 3 (Personal, erledigt – Kern)
- `src/staff.js`: 5 Rollen (Operator, Elektriker, Instandhalter, Technologe, Verkäufer), Bewerber mit Eigenschaften, Einstellen/Ablehnen/Kündigen, Weiterbilden, Befördern, Prämie, Verträge (2 Spieljahre = 4 h Spielzeit, Verlängern +5/+15 %, Auto-Verlängerung), Moral (Störungen, Unterbesetzung), Abwesenheit, Reserve vertritt, Stellenlimits (+Abteilungen kaufbar), Lohn laufend.
- Wirkungen: Operator → Kapazität, Elektriker → seltener Störungen, Instandhalter → automatische Reparatur, Technologe → Linien-Effizienz, Verkäufer → Verkaufspreis. Alte Mitarbeiter-Stufen werden beim Laden zu Operatoren migriert.
- Nicht umgesetzt: Schichtplanung, Labor/Lehrlinge/Schichtleiter/Werkleiter/Service, Pausenräume/Kantine, sichtbare Reparaturwege der Mitarbeiter, Verhandlungen über Urlaub/Belastung.

## Schritt 4 (Labor & Qualität, erledigt)
- `src/lab.js`: Qualität aus Einzelfaktoren (Labor, Latexsorte, Anlagenzustand, Betriebsmodus, Technologen, Labormitarbeiter, Operator-Qualifikation, Moral) wirkt auf den Preis (×0,7–1,15). Latex-Shop: 4 Güteklassen, 2 Lieferanten, Mengenrabatt, Lieferzeit, schwankender Preis, Vorrat läuft pro Betriebssekunde. Kein Latex = −25 % Qualität.
- Kundenklassen (Standard/Premium/Hochleistung) und Stärken (60/100/140 mm) in Aufträgen; verfehlte Klasse → Rückerstattung + Reklamation mit Ursache; zufällige Reklamationen bei Q < 90 %. Labor-Menü zeigt Faktoren, Vorrat, Reklamationsverlauf.
- Nicht umgesetzt: freie Produktrezepte/Dichten als Spielerauswahl, Lieferverträge, Rohstoffqualität der Hackschnitzel.

## Schritt 5 (Baumodus & Rohrwege, erledigt – Kern)
- Baumodus (Hammer-Knopf rechts): Anlage antippen → Verschieben (kleine Gebühr), Drehen (90°), Einlagern (Level/Ausbau bleiben, kein Geld zurück), Lager-Menü zum Wiederaufstellen, Rückgängig/Wiederholen (20 Schritte, Gebühren werden bei Undo erstattet). Kollisionen/Überlappungen ausgeschlossen (nur freie Rasterfelder), Zusatzmaschinen und nächster Anlagentyp suchen ein freies Feld.
- Rohrnetz (Band, Blowline, Dampf, Wasser) wird nach jeder Änderung neu berechnet: kürzester Weg auf den Gassen zwischen den Feldern (2.610 Routen automatisch auf Kollisionen geprüft: 0). Längere Wege kosten bis zu 15 % Leistung (Anzeige im Baumodus und in der Leitwarte).
- Nachtrag (erledigt): A*-Wegfindung auf dem Gassennetz (Abbiege-Strafe), Anschlussseiten pro Anlage (Drehen: Auto → Nord → Ost → Süd → West; Anlage wird mitgedreht), Grundstückskauf (Reihen 4 und 5 gesperrt, 2 Ausbaustufen, Preis skaliert mit Einkommen), 5 speicherbare Layouts (mit Umbaugebühr, rückgängig machbar), 10 Farbschemata (Shader-Tönung), Innenansicht (Dächer/hohe Aufbauten ausblenden). Menü: Baumodus → „Werk anpassen“.
- Nicht umgesetzt: Geländeformen/Höhenunterschiede, Tönung des Bodens im Farbschema.

## Schritte 6–8 (Prestige, Forschung, Wirtschaft, Betrieb – erledigt)
- 5 Prestigestufen (Bonus +10…+50 %, Fähigkeitspunkte, 5 Fähigkeiten, Vorschau-Dialog, Personal bleibt ab Stufe 2, Branchenwahl: Dämmplatten / MDF / Pellets als Wirtschafts-Varianten mit gleicher 3D-Anlage).
- Forschungsbaum mit Voraussetzungen (14 Techs): Energieeffizienz, Wartung, Spedition, Qualitätslabor, Personal, Marktzugang.
- Finanzen: Kredit mit Zins, 3 Konkurrenten + Preisindex, Einnahmen-Statistik, Rahmenvertrag.
- Betrieb: Jahreszeiten (20 min) und Wetter mit Kosten-/Preiswirkung (Bodenfarbe wechselt), Schichtmodelle, Produkt-Rezepte (Dichte), Holz-Lieferant (Preis/Qualität), Ersatzteile (Reparatur braucht Teile), Pausenraum, Tagesaufgaben, Meldungszentrale, abgeleitetes Prozessfenster (Druck/Temperatur), dynamische Hilfe-Tipps.
- Nachtrag: Geländehügel außerhalb des Werks (Straße/Fluss bleiben flach), Wartung je Anlage (Verschleiß, Warten mit Ersatzteil, Ausfälle treffen eher verschlissene Anlagen), Schichtzuteilung je Mitarbeiter mit Abdeckung (max. −8 %), freie Rezepte (Dichte 100–260, Stärke 40–200), Rohstoffcharge als schwankende Qualität, sichtbarer Mechaniker an defekten Anlagen, geführtes Tutorial für die neuen Menüs.
- Prozessfenster ist jetzt eine einfache Regelsimulation: Druck/Temperaturen folgen Sollwert-Fahrweise (Schonend/Normal/Scharf), Betriebsmodus und Dampfversorgung mit Trägheit; Überschreitung senkt Qualität und erhöht Verschleiß, Dampfmangel kostet Leistung. Wetter hat Partikel (Regen, Schnee, Sturm), Winterboden ist heller, Farbschema tönt auch das Gelände. Branchen ändern Produktnamen und Wirtschaftswerte.
- Ehrlich: Das Prozessfenster ist keine physikalische Simulation (keine Wärme-/Stoffbilanzen). Branchen haben weiterhin dieselben 3D-Modelle und Maschinen.
 / noch nicht implementiert (aus dem Master-Prompt)
Nicht begonnen: Temperatur-/Druck-Simulation, Schichten und Pausenräume, Wartungs-/Ersatzteilsystem, Konkurrenz/Kredite, Forschungsbaum, 5 Prestigestufen, weitere Welten, Wetter/Jahreszeiten, Farbindividualisierung, Assistent mit Analyseansichten, Benachrichtigungszentrale.
Grafik: Modelle bleiben Low-Poly mit Detailshader; Framerate nur mit Software-Rendering getestet.

## Nächste Schritte (empfohlene Reihenfolge)
1. (erledigt) Hackschnitzel-Verkauf + Rohstoffkosten.
2. (erledigt) Leitwarte + Engpass-Ursachen + Betriebsmodi.
3. (Kern erledigt) Personalsystem; offen: Schichten, Pausenräume, sichtbare Reparatur.
4. (erledigt) Baumodus inkl. Grundstück, Layouts, Farben.
5. (erledigt) Labor/Latex/Reklamation. Danach: Baumodus, Prestige-Stufen, Forschungsbaum, Wirtschaft (Kredite, Konkurrenz).
