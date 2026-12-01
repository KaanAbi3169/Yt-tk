# Webagentur Schweiz – automatisierte Akquise für lokale Geschäfte

Findet Geschäfte (Start: Küssnacht am Rigi), prüft deren Website, entscheidet nachvollziehbar, ob sich ein Entwurf lohnt,
gestaltet eine passende Website und schreibt eine persönliche Akquise-Mail vor. **Versand und Veröffentlichung löst immer du selbst aus.**
Keine Abhängigkeiten (`npm install` nicht nötig) – nur Node.js ≥ 22.13.

## Täglicher Betrieb
```
cd webagentur
npm start            # Dashboard auf http://localhost:8787/ + eingebauter Tagesdurchlauf (Zeit unter «Einstellungen», Standard 06:30 Zürcher Zeit)
npm run daily        # alternativ für Cron: ein Tagesdurchlauf (läuft pro Tag nur einmal, auch bei zwei Prozessen)
npm run demo         # fiktive Demo-Firmen anlegen und durchlaufen lassen
npm test             # Unit-/Integrationstests;   npm run e2e → kompletter UI-Test mit Playwright (Screenshots in data/screenshots/)
```
Eigene CSV: im Dashboard unter «Import & Suche» oder Datei in `data/import/*.csv` legen (wird beim Tagesdurchlauf importiert).
Daten liegen in `data/agentur.db` (SQLite, nicht im Git).

## Schlüssel / Zugänge (alles optional)
| Zweck | Wo eintragen | Ohne Eintrag |
|---|---|---|
| Claude (Mailtext mit günstigem Modell, Design-Konzept mit starkem Modell, Wartungsagent) | Umgebungsvariable `ANTHROPIC_API_KEY` vor `npm start` (z. B. `export ANTHROPIC_API_KEY=sk-ant-…`) | alles läuft regelbasiert, kostenlos |
| OpenStreetMap-Suche | kein Schlüssel; Server braucht Zugriff auf `overpass-api.de` und `nominatim.openstreetmap.org` | eigene CSV nutzen |
| Absender/IBAN auf Rechnungen und Mails | Dashboard → Einstellungen → «Absender & Rechnung» | Rechnung wird verweigert, solange Name/Strasse/PLZ fehlen |
| Modellpreise für Kostenanzeige | Einstellungen (Preis pro Mio. Tokens) | nur Tokens werden angezeigt |

## Freigabe → Go-live
Beim Kunden im Dashboard unter «Freigabe & Go-live» die Freigabe des Kunden (PDF/Bild/E-Mail) hochladen und den Betrag eintragen. Das System erledigt danach:
1. Freigabe sicher ablegen (Prüfsumme, jede Datei nur einmal), 2. Auftrag + Rechnung (idempotent), 3. Produktionsfassung ohne Entwurfsmarkierungen (nur wenn keine Angaben mehr fehlen – sonst Liste, was zu ergänzen ist),
4. Hosting-Empfehlung (Regelwerk: Schweizer Datenstandort, Kosten, Formulare, Automatisierbarkeit), 5. DNS-Mail an den Domain-Verwalter, 6. Checkliste (Fotorechte, Impressum/Datenschutz, Domain, Kunde hat Endfassung gesehen).
**Veröffentlicht wird nie automatisch:** erst nach Checkliste und ausdrücklicher Bestätigung. Entweder Paket (ZIP) selbst hochladen und «als veröffentlicht bestätigen», oder mit `NETLIFY_TOKEN` + `NETLIFY_SITE_ID` direkt bei Netlify (nur mit Mocks getestet).

## Redaktion: Kunden pflegen News selbst
Beim Kunden im Dashboard («Freigabe & Go-live» → «Redaktionszugang erzeugen») entsteht ein geheimer Link zu einem einfachen Formular (Handy/PC) für Neuigkeiten und Anlässe.
Die Kunden-Website lädt ihre Einträge zur Laufzeit aus einem öffentlichen JSON-Feed – ohne neue Veröffentlichung der Seite.
Betrieb: `npm run redaktion` startet einen schlanken Server NUR für Redaktion + Feed (Dashboard bleibt privat). Ihn hinter HTTPS (z. B. Reverse Proxy) erreichbar machen und die Adresse unter Einstellungen → «Redaktion für Kunden» eintragen.
Der Link wird nur einmal angezeigt (in der Datenbank steht nur ein Hash) und lässt sich jederzeit erneuern; falsche Links werden gedrosselt.

## Aufbau (Agenten)
| Aufgabe | Umsetzung |
|---|---|
| Recherche (OSM/CSV) | Code; Herkunft + Lizenz je Datensatz |
| Firmenabgleich | Code: Quellen-ID, Domain, E-Mail, Telefon, normalisierter Name+Ort, Filialen, Widersprüche → Dubletten-Tab; zusätzlich UNIQUE-Indizes + `BEGIN IMMEDIATE` |
| Website-Audit | Code (HTTP-Abruf, optional Handy-Test im echten Browser): Beobachtung / Vermutung / Technisch getrennt, Branchenprofil |
| Design | Code (Branchen-Layouts, nichts erfunden, fehlende Angaben gelb); starkes Claude-Modell wählt nur das Konzept, nur für Top-Kandidaten (Limit/Tag) |
| Mail | günstiges Modell, sonst Vorlage; Schweizer Hochdeutsch (ss), 1 überprüfter Punkt, Schlussfrage |
| Buchhaltung / Statuswechsel / Qualitätsprüfung | Code (Rappen-Ganzzahlen, idempotent, Snapshot) |
| Wartung | `npm run maintain -- apply patch.json` oder Dashboard: eigener Git-Worktree/-Zweig `wartung/…`, Tests, Datenprüfung, optional Auto-Merge, Protokoll mit Rückweg |

Hinweis Recht: Persönliche Einzelmails an Firmen sind nicht dasselbe wie Massenwerbung (UWG Art. 3 Abs. 1 lit. o), die Mail enthält Absender und Abmeldehinweis – im Zweifel rechtlich prüfen. Rechnung enthält keinen QR-Einzahlungsschein.
