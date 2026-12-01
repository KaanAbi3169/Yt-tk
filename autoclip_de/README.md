# AutoClip auf Deutsch

Deutsch-Paket für [AutoClip](https://github.com/zhouxiaoka/autoclip) (KI schneidet lange Videos automatisch in Clips).
Getestet mit dem AutoClip-Stand `ff5c5a1` vom 01.12.2026.

## Was es ändert
| Bereich | Vorher | Nachher |
|---|---|---|
| Oberfläche | Deutsch vorhanden, aber 84 Texte noch Englisch (Stapel-Upload, „Stil klonen“ …) | komplett Deutsch |
| Startsprache | Englisch, wenn das System keine bekannte Sprache meldet | Deutsch |
| KI-Ausgabe (Clip-Titel, Themen, Begründungen, Sammlungstitel) | Chinesisch, weil alle 41 Prompts chinesisch sind | Deutsch |
| Fehler- und Statusmeldungen des Backends | 503 Texte nur Chinesisch | Deutsch (`backend_meldungen_de.json`, 671 Stellen im Code) |

Für die KI-Ausgabe wird an jeden Prompt eine feste Anweisung „alles auf Deutsch, JSON-Format unverändert“ angehängt.
Die Prompts selbst bleiben chinesisch, weil AutoClips Code ihr Format erwartet; das Modell schreibt die Ergebnisse trotzdem auf Deutsch.

## Installation
```bash
git clone https://github.com/zhouxiaoka/autoclip
python3 autoclip_de/deutsch_machen.py autoclip
```
Danach AutoClip wie in dessen README beschrieben starten. In der App kann man die Sprache zusätzlich unter Einstellungen → Sprache → Deutsch fest einstellen.

Nach einem AutoClip-Update (`git pull`) das Skript einfach noch einmal ausführen; es ändert nichts doppelt.

## Bekannte Grenzen
- Die 41 Standard-Fehlermeldungen in `backend/core/failure_messages.json` bleiben im Original: Die Oberfläche übersetzt sie selbst ins Deutsche und erkennt zwei davon am Wortlaut.
- Interne Log-Ausgaben (nur in Logdateien, nicht in der App) bleiben Chinesisch.
- Der AutoClip-Test `frontend/tests/i18n.test.cjs` erwartet Englisch als Startsprache und schlägt nach der Umstellung an dieser einen Stelle fehl. Das ist so gewollt.

## Nur mit dem Handy (empfohlen für eigenen Gebrauch)
Kein Computer, kein eigener KI-Schlüssel nötig. Claude ist das Gehirn, AutoClip die Schnittmaschine:
1. In der Claude-App (Code-Sitzung mit diesem Repo) schreiben: **„Mach Clips aus <Link>“** oder ein Video anhängen.
2. Claude führt `autoclip_de/einrichten.sh` aus, liest das Video ein (`ingest`: Download + Untertitel),
   sucht die besten Stellen aus, schreibt deutsche Titel, Aufhänger und Beschreibungen (`beispiel_plan.json` zeigt das Format)
   und rendert sie (`render`: 1080×1920 mit Untertiteln).
3. Die fertigen Clips schickt Claude dir direkt in den Chat; von dort speichern oder teilen.

Grenzen: YouTube blockiert Downloads aus der Cloud manchmal, dann das Video selbst anhängen.
Eingebrannte Untertitel sind in der Sprache des Videos; Titel und Aufhänger sind Deutsch.
