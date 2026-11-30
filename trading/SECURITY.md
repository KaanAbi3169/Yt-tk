# Sicherheit

## Bedrohungsanalyse (STRIDE-Kurzfassung)
| Bedrohung | Beispiel | Gegenmassnahme | Test |
|---|---|---|---|
| Spoofing | Fremder ruft Dashboard-Steuerung auf | HTTP Basic (≥ 12 Zeichen), nur 127.0.0.1 gebunden, CSRF-Token für POST | `test_dashboard_requires_auth_and_csrf` |
| Tampering | Limits erhöhen, Audit-Log fälschen | HMAC-signierte Politik, Hash-Kette, Agenten-Schreibverbot | `test_approval_bound_to_exact_policy_bytes`, `test_audit_chain_detects_tampering` |
| Repudiation | „Wer hat Notfallstopp ausgelöst?" | Audit-Log mit Akteur für jede Moduswechsel/Order | `test_audit_chain_detects_tampering` |
| Information Disclosure | API-Key in Log/Prompt/Dashboard | Secrets nur aus Env, `redact()`, Dashboard liefert keine Secrets, Secret-Scan-Test | `test_redaction`, `test_no_secrets_committed` |
| Denial of Service | Broker/KI-Ausfall | SAFE_MODE, deterministische Schutzlogik ohne KI | `test_broker_outage_enters_safe_mode` |
| Elevation of Privilege | Prompt Injection lässt Agent handeln | Modelle können keine Orders senden, nur verschärfen; Injection ⇒ FAIL | `test_news_with_injection_blocks_trade` |

## Zugangsdaten
- Nur Umgebungsvariablen/Secret-Store (`.env` ist git-ignoriert, `.env.example` ohne Werte).
- Broker: **separate Test- und Produktionsschlüssel**, Trading-only, **keine Auszahlungsberechtigung**, IP-Whitelist, falls angeboten.
- Marktdaten: Read-only-Schlüssel.
- Rotation: neuen Schlüssel anlegen → `.env` ersetzen → Neustart → alten Schlüssel widerrufen; im Audit-Log vermerken.
- `OWNER_APPROVAL_KEY` gehört nicht auf den Server, wenn möglich (nur zur Freigabe kurz setzen).

## Härtung
- Docker: Non-root-User, `read_only`, `no-new-privileges`, Dashboard nur auf `127.0.0.1` – Fernzugriff über VPN/Reverse-Proxy mit TLS.
- HTTP-Header: CSP, `X-Frame-Options: DENY`, `nosniff`, `no-referrer`; keine OpenAPI/Docs-Endpunkte.
- Abhängigkeiten gepinnt (`requirements.txt`), `pip-audit` in CI.
- Backups: `python -m ats.cli backup` (SQLite-Backup-API + automatischer Wiederherstellungstest).

## Regulierung (nicht juristisch geprüft)
Für privaten Eigenhandel in der Schweiz ist i. d. R. keine FINMA-Bewilligung nötig; zu beachten sind u. a. Broker-AGB
(automatisierter Handel/API-Nutzung), Marktmissbrauchsregeln (FinfraG), steuerliche Einstufung („gewerbsmässiger Wertschriftenhandel"
nach ESTV-Kriterien bei hoher Handelsfrequenz). **Vor Live-Betrieb durch den Eigentümer bzw. Fachperson zu klären.**

## Melden
Sicherheitsbefunde → Incident (Dashboard) + Security-Guardian-Agent; kritische Befunde ⇒ EMERGENCY_STOP.
