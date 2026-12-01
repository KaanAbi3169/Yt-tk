# Betrieb nur mit dem iPhone (kein PC nötig)

Das System läuft **stündlich in der Cloud (GitHub Actions)** – genau wie dein Video-Uploader. Du brauchst nur die **GitHub-App** (oder Safari). Es entstehen keine Claude-Kosten (ALGORITHM_ONLY), und für dieses öffentliche Repository sind GitHub Actions kostenlos.

## Einmalige Einrichtung (5 Minuten, alles am iPhone)
1. **Workflow aktivieren:** Die Datei `.github/workflows/trading.yml` muss auf dem Standard-Branch des Repositorys liegen (dort laufen Zeitpläne). Das erledigt Claude nach deiner Zustimmung.
2. **Signaturschlüssel als Secret hinterlegen** (Safari, github.com, Desktop-Ansicht): Repository → *Settings* → *Secrets and variables* → *Actions* → *New repository secret*.
   - Name: `OWNER_APPROVAL_KEY`
   - Wert: eine lange Zufallszeichenfolge (mind. 16 Zeichen, z. B. aus deinem Passwortmanager). Bewahre sie im Passwortmanager auf.
3. *Optional* Telegram-Push zusätzlich zu GitHub-Benachrichtigungen: Secrets `TELEGRAM_BOT_TOKEN` und `TELEGRAM_CHAT_ID`.
4. **Benachrichtigungen:** In der GitHub-App das Repository „beobachten“ (*Watch*). Notfälle und Fehler kommen dann als Ticket mit Push-Nachricht.
5. **Erster Lauf:** GitHub-App → Repository → *Actions* → **trading** → *Run workflow* → Aktion `validate` (prüft die Strategien auf echten Kraken-Daten und startet danach den ersten Zyklus).

## Täglicher Gebrauch
| Was | Wie (GitHub-App) |
|---|---|
| **Status ansehen** | Branch `trading-state` → `STATUS.md` (Portfoliowert, Gewinn nach Kosten, Kapitalkurve, Positionen, Entscheidungen, Störungen) |
| Tagesberichte | Branch `trading-state` → Ordner `reports/` |
| **Pausieren** | Branch `trading-state` → *+* → neue Datei `PAUSE` (Inhalt egal) → *Commit*. Weiter: Datei löschen |
| **Notfallstopp** | Datei `STOP` anlegen. Löschen hebt einen **per Datei** ausgelösten Stopp auf |
| Sofort-Aktion | *Actions* → **trading** → *Run workflow* → `pause`, `resume`, `emergency-stop`, `report`, `validate` |
| KI-Profil | *Run workflow* → `profile-eco` / `profile-balanced` / `profile-performance` |
| Risikowerte ändern | Branch `claude/autonomous-ai-trading-system-qfcori` → `trading/configs/risk_policy.toml` → Stift-Symbol → bearbeiten → *Commit*. Die Signatur ist danach ungültig |
| **Risikowerte signieren** | *Run workflow* → Aktion `approve-risk`, Feld *confirm* = `GENEHMIGT` (nutzt das Secret aus Schritt 2) |

Ein automatischer Notfallstopp (z. B. 8 % Drawdown) lässt sich **nicht** durch Löschen einer Datei aufheben, sondern nur bewusst mit *Run workflow* → `resume`.

## Wichtig zu wissen
- **Öffentliches Repository:** Der Branch `trading-state` (simulierte Paper-Ergebnisse) ist öffentlich lesbar. Vor einem echten Live-Handel muss das Repository **privat** werden. Dann zählen Actions-Minuten: stündlich ca. 720–1'440 Min./Monat, das Gratiskontingent beträgt 2'000 Min.
- **Takt:** stündlich, Minute 23. GitHub kann geplante Läufe bei hoher Last einige Minuten verzögern. Für die verwendeten Tagesstrategien ist das unkritisch.
- **Sicherung:** Der Zustand liegt in `trading-state` (immer genau ein aktueller Stand). Zusätzlich gibt es täglich ein Backup als Actions-Artefakt (90 Tage).
- Das lokale Web-Dashboard (`INSTALL.md`) brauchst du nicht. `STATUS.md` ersetzt es auf dem iPhone. Fragen kannst du jederzeit Claude in der App stellen.
