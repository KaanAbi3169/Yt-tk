# Model Routing

Implementierung: `ats/model_router/router.py`, Konfiguration: `configs/models.toml`.

## Eskalationsleiter
`Code → Haiku 5.5 → Sonnet 5.5 → Opus 5.5 → Fable 5.2 (standardmässig deaktiviert)`

| Stufe | Modell-ID | Input/Output USD pro 1 Mio. Token | Einsatz |
|---|---|---|---|
| Code | – | 0 | Risiko, Ausführung, Datenvalidierung, Routing, Anomalie-Erkennung, alle Berechnungen |
| Haiku | `claude-haiku-5-5` | 0.10 / 0.50 | News-Klassifikation, Zusammenfassungen, Log-Triage, Berichtstext |
| Sonnet | `claude-sonnet-5-5` | 2 / 10 | Orchestrierung, Analyse, Devil's Advocate (Standard), QA |
| Opus | `claude-opus-5-5` | 4 / 20 | Strategieforschung, Devil's Advocate bei hoher Volatilität, Sicherheit, Ursachenanalyse |
| Frontier | `claude-fable-5-2` | 8 / 40 | Nur nach expliziter Aktivierung durch den Eigentümer |

## Betriebsmodi
| Modus | Verhalten |
|---|---|
| **ALGORITHM_ONLY** (Standard) | Kein externer KI-Aufruf. Alle Agentenaufgaben laufen deterministisch, LLM-Agenten sind inaktiv. Voll testbar ohne API-Kosten |
| **AI_ASSISTED** | Nur mit `ANTHROPIC_API_KEY` **und** Budgetfreigabe durch dich (Dashboard „KI & Agenten" oder `python -m ats.cli ai approve-budget --daily X --monthly Y`) |

## Kostenprofile
| Profil | Stufenwahl | Effort | Eskalationen | Cache-TTL |
|---|---|---|---|---|
| **ECO** (Standard) | eine Stufe günstiger, aber mit Untergrenzen (Orchestrierung, Devil's Advocate, Signalprüfung, Sicherheit, Ursachenanalyse, Strategieforschung ≥ Sonnet) | low / low / medium | 1 | ×4 |
| BALANCED | wie konfiguriert | Standard | 2 | ×1 |
| PERFORMANCE | wie konfiguriert, Frontier nur falls aktiviert | high | 2 | ×0.5 |

## Zusätzliche Schutz- und Sparmechanismen
Ergebnis-Cache (SQLite, aufgabenabhängige TTL) · Kontextkompression (Rundung, gekürzte Listen und Texte) · Tokenbudget pro Agent und Tag · max. 30 Aufrufe pro Agent und Stunde (Schleifenschutz) · max. 2 parallele Aufrufe · 429/529 → Abkühlphase gemäss `retry-after`, kein Retry-Sturm · serverseitiger Refusal-Fallback (`fallbacks: "default"`) für Sonnet/Opus · Selbstauswertung (`ai self-evaluate`): Eine günstigere Stufe wird nur mit ≥ 30 Aufrufen und ≥ 97 % Validator-Erfolg übernommen. Teurere Stufen werden nur als Freigabeanfrage an dich gestellt.

Aktuelle Zuordnung pro Agent: Dashboard → KI & Agenten.

## Regeln
1. **Deterministische Aufgaben rufen nie ein Modell auf** (`risk_decision`, `order_execution` → `ValueError`).
2. **Eskalation nur bei objektivem Fehlschlag**: ungültiges JSON, fehlende Schlüssel, Validator lehnt ab, Ablehnung (`refusal`). Selbsteinschätzung zählt nicht. Max. 2 Eskalationen.
3. **Modelle dürfen Entscheidungen nur verschärfen** (WAIT/REJECT), nie freigeben oder Grössen bestimmen.
4. **Keine zuverlässige Validierung ⇒ keine neue Position** (`ModelUnavailable`/`BudgetExceeded` ⇒ WAIT).
5. **Budgets** (Tag/Monat, CHF) aus `risk_policy.toml`; Überschreitung ⇒ harte Sperre + Modus PAUSED; Schutzmechanismen laufen weiter.
6. **Modell-IDs nie erfinden**: nur IDs aus `models.toml`; `discover()` deaktiviert alles, was die Models-API nicht liefert. Ein Test verhindert hartkodierte IDs im Code.

## Kostenoptimierung
- Prompt Caching: stabiler System-Prompt mit `cache_control: ephemeral`, variable Daten danach.
- Kompakte JSON-Ein-/Ausgabe, `max_tokens` pro Stufe begrenzt, Concurrency-Semaphore (3).
- Ereignisgesteuert: Agenten laufen nur bei Kandidaten-Signalen, Incidents oder geplanten Jobs.
- Batch-Verarbeitung (50 % Rabatt) für nicht zeitkritische Nachtjobs (Learning-Reviews) über die Message-Batches-API – vorgesehen, noch nicht aktiviert.
- Effort: Haiku `low`, Sonnet `medium`, Opus `high`.
- Jeder Aufruf landet in `ai_usage` (Tokens, Cache-Hits, Kosten, Eskalation) → Dashboard „Agenten" und Cost-Manager-Agent.

## Messung
Kosten pro **erfolgreich abgeschlossener** Aufgabe = Σ cost_usd / Σ success je Task. Eine Stufe wird nur dann dauerhaft
geändert, wenn ein reproduzierbarer Vergleich (gleiche Eingaben, Validator) bessere Kosten bei gleicher Erfolgsquote zeigt.

## Status
Mit einem dokumentierten Fake-Client getestet (`tests/test_platform.py`: Modi, Budgetfreigabe, Profile, Cache, Kompression, Rate-Limit, Schleifenschutz, Selbstauswertung). **Gegen die echte Anthropic-API NICHT getestet** (kein Schlüssel vorhanden). Die Modell-IDs stammen aus der offiziellen Modelltabelle vom 3.11.2026; zur Laufzeit gleicht `discover()` sie mit der Models-API ab.
In der Standardkonfiguration (`use_llm_* = false`) läuft das Handelssystem vollständig ohne KI.
