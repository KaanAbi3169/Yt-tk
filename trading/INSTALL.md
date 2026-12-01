# Installation & Betrieb

Zwei Varianten. **A** ist am einfachsten und wurde vollständig getestet (Installation aus frischer Kopie, Start, Bedienung, Backup, Wiederherstellung, Stopp – 30.11.2026, Linux). **B** wurde nur statisch geprüft (`docker compose config`); Build und Integration laufen in der CI (siehe unten).

## Voraussetzungen
- Python **3.12 oder neuer** (getestet: 3.13)
- Internetzugang zu `api.kraken.com` und `assets.kraken.com` (Marktdaten)
- ca. 200 MB Speicher (inkl. Kraken-Historie)

## Variante A – lokal ohne Docker

### Linux / macOS
```bash
cd trading
bash scripts/install.sh          # venv, Pakete, Datenbank, offizielle Kraken-Historie, Assistent, Prüfung
bash scripts/start.sh            # Engine (Paper Trading auf Live-Kursen) + Dashboard
# Dashboard: http://127.0.0.1:8080  (Benutzer/Passwort aus dem Assistenten)
bash scripts/stop.sh             # sicherer Stopp
```

### Windows (PowerShell)
```powershell
cd trading
powershell -ExecutionPolicy Bypass -File scripts\install.ps1
powershell -ExecutionPolicy Bypass -File scripts\start.ps1
powershell -ExecutionPolicy Bypass -File scripts\stop.ps1
```
⚠️ Die Windows-Skripte sind **hier nicht ausgeführt worden** (kein PowerShell in der Entwicklungsumgebung). Sie werden in der CI auf `windows-latest` getestet. Unter Windows beendet `stop.ps1` die Prozesse sofort (kein SIGTERM). Das ist sicher, weil der Zustand in der Datenbank liegt und beim nächsten Start abgeglichen wird.

### Werkzeuge
| Zweck | Befehl |
|---|---|
| Abhängigkeits- & Umgebungsprüfung | `python -m ats.cli doctor` |
| Konfigurationsassistent (Terminal) | `python -m ats.cli setup` – alternativ im Dashboard: Tab **Einrichtung** |
| Datenbank initialisieren/migrieren | `python -m ats.cli init-db` |
| Health Check (Exit-Code 0/1) | `python -m ats.cli health [--require-engine]` |
| Backup (+ automatischer Wiederherstellungstest) | `bash scripts/backup.sh` / `scripts\backup.ps1` |
| Wiederherstellung (Dienst vorher stoppen) | `bash scripts/restore.sh data/backups/<datei>.sqlite` |
| Marktdaten aktualisieren | `python -m ats.cli data download` · Universum: `data universe` · Qualität: `data quality` |
| Strategien validieren | `python -m ats.cli validate` |
| Historische Simulation | `python -m ats.cli simulate --days 365 --fresh` |
| Steuerexport | `python -m ats.cli tax export --year 2026 --start-portfolio 1000` |
| KI-Status / Profil | `python -m ats.cli ai status` · `ai profile ECO` |

Logs: `data/logs/engine.log` (rotierend 5 × 5 MB, Secrets werden geschwärzt). Tagesberichte: `reports/daily_*.md`.

### Automatischer Start (optional)
- **Linux (systemd, Benutzerdienst):** `ExecStart=<pfad>/trading/.venv/bin/python -m ats.cli run --log-file data/logs/engine.log`, `WorkingDirectory=<pfad>/trading`, `Restart=on-failure`, `KillSignal=SIGTERM`, `TimeoutStopSec=60`.
- **macOS:** launchd-Agent mit denselben Parametern.
- **Windows:** Aufgabenplanung „Beim Anmelden“ → `scripts\start.ps1`.

## Variante B – Docker Compose
```bash
cd trading
cp .env.example .env          # DASHBOARD_PASSWORD (>= 12 Zeichen) setzen
docker compose up -d          # init (DB + Kraken-Historie) -> engine + dashboard
docker compose ps
docker compose logs -f engine
docker compose stop           # sicherer Stopp (60 s Gnadenfrist)
```
- Dashboard nur auf `127.0.0.1:8080`. Fernzugriff ausschliesslich über VPN oder einen TLS-Reverse-Proxy.
- Container: Non-root, read-only, `cap_drop: ALL`, `no-new-privileges`, Log-Rotation, automatische Neustarts, Healthchecks.
- Backup im Container: `docker compose exec engine python -m ats.cli backup`.

**Teststatus B:** Die statische Prüfung (`docker compose config`, Dockerfile-Quellen, CLI-Befehle) ist **getestet**. Der echte Build und Lauf ist **NICHT lokal getestet** (kein Docker-Daemon). Er läuft automatisch im CI-Job `docker` (`.github/workflows/trading-ci.yml`).

## Sicherheitshinweise
- `.env` hat die Rechte 600 und wird nie committet. Secrets erscheinen weder im Dashboard noch in Logs.
- Kraken-API-Schlüssel: **ohne** Auszahlungsrecht, möglichst mit IP-Whitelist. Für Paper Trading sind **keine** Schlüssel nötig.
- Die private Kraken-API bleibt aus (`KRAKEN_PRIVATE_ENABLED=false`), bis du den Live-Betrieb ausdrücklich freigibst.
