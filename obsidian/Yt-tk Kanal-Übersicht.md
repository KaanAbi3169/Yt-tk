---
title: Yt-tk Kanal-Übersicht
date: 2026-12-08
tags:
  - yt-tk
  - kanal
  - automatisierung
aliases:
  - Kanal-Übersicht
  - highlightmighlight
kanal: "@highlightmighlight"
plattformen:
  - TikTok
  - YouTube Shorts
repo: https://github.com/KaanAbi3169/Yt-tk
status: live
---

# Yt-tk Kanal-Übersicht

Automatischer deutschsprachiger Faceless-Kanal **@highlightmighlight** (TikTok + YouTube Shorts, 9:16).
Stand: ==8. Dezember 2026==.

> [!important] Aktuelle Inhaberanweisung (04.12.2026)
> Neu produziert wird **nur noch die Serie „Verschwörungsakte“**. Die Regeln mit erlaubten und gesperrten Themen stehen im Repo unter `docs/VERSCHWOERUNGSAKTE.md`.
> Fertige Videos der alten Formate im Vorrat dürfen noch gepostet werden.

> [!warning] Offener Punkt
> Nach dem 04.12. wurden noch Videos im alten Stil produziert (N036 Fledermaus-Mythos, N037 Sonne verschwindet, N038 fünf Sinne).
> Die Produktions-Sitzung liest die neue Regel offenbar nicht. → In der Sitzung, die täglich produziert, auf `docs/VERSCHWOERUNGSAKTE.md` verweisen.

---

## Wie alles zusammenhängt

```mermaid
graph LR
    R[Radar & Themenliste<br/>GitHub Actions] --> P[Produktion<br/>Claude-Sitzung]
    P -->|Videos + Daten| M[(Branch media)]
    M --> U[Uploader<br/>GitHub Action]
    U -->|plant Posts| B[Buffer]
    B --> T[TikTok]
    B --> Y[YouTube Shorts]
    T & Y --> A[Analyse, Retention,<br/>Kommentare]
    A -->|Zahlen, Lernen| M
    M --> R
```

- **Code:** Branch `claude/faceless-video-automation-pc59ot`
- **Daten & Videos:** Branch `media` (Inventar, Berichte, MP4s)
- **Posten:** ausschließlich über **Buffer**. Direkt-Uploads per API würden ohne App-Freigabe privat landen.
- **Stimme:** ElevenLabs bzw. Piper (kostenlos). Bilder: eigene Grafiken plus frei lizenzierte Fotos (Wikimedia Commons, Quelle wird eingeblendet).

---

## Was wann läuft (Zürich, Winterzeit)

| Zeit | Was | Wer | Notiz |
|---|---|---|---|
| ca. 06:00–07:00 | **Produktion** neuer Videos | Claude-Sitzung | max. 3 pro Lauf |
| 06:37 | **Uploader** plant die Posts des Tages | Action `uploader.yml` | Wiederholung 08:37, Vorplanung 20:37 am Vortag, Doppelschutz |
| 07:10 | Tageszyklus & Code-Prüfung | Sitzung „Go Brudi“ | Wächter, Dashboard |
| 20:20 | Themen-Radar | Action `radar.yml` | Kandidaten für die Themenliste |
| 20:40 | Selbstprüfung | Action `selfcheck.yml` | Bericht vor 07:10 |
| 21:43 | **Analyse & Tagesbericht** | Action `analyse.yml` | `data/reports/` im Branch media |
| 22:05 | Retention (YouTube Analytics) | Action `retention.yml` | |
| 22:20 | Kommentare auswerten | Action `kommentare.yml` | |
| 22:35 | Hook-Test | Action `hooktest.yml` | |
| Mo 05:17 | Muster-Analyse YouTube Shorts | Action `muster.yml` | |
| So 22:30 | Aufräumen media-Branch | Action `compact.yml` | |

> [!info] Sendeplan (fest, seit 27.11.2026)
> **Mo–Fr:** Kurzvideo TikTok 10:00 / YouTube 10:00, zweites Kurzvideo TikTok 18:00 / YouTube 16:00
> **Sa–So:** ein Kurzvideo, TikTok 10:00 / YouTube 16:00
> An Tagen mit Langvideo (16:00) entfällt der zweite Kurzvideo-Slot (YouTube-Tageslimit).

> [!note]- Nicht Teil des Kanals
> Im selben Repo laufen auch `trading.yml` (stündlich) und die Spiel-Ordner (`lignatherm-*`, `holzfaser-werk`). Die haben mit dem Videokanal nichts zu tun.

---

## ⏸️ Pausieren

> [!danger] Not-Aus – alles stoppen
> 1. GitHub (App oder Browser) → Repo **Yt-tk** → Branch **media**
> 2. **Add file → Create new file** → Name `PAUSE` → Commit
> 3. Bereits in Buffer geplante Posts in der **Buffer-App** löschen
>
> **Wieder starten:** Datei `PAUSE` (oder `STOP`) im Branch media löschen.

> [!tip] Nur das Posten stoppen
> GitHub → Repo **Yt-tk** → Settings → Secrets and variables → Actions → **Variables** → `UPLOADER_LIVE` auf `false` setzen.
> Produktion und Analyse laufen dann weiter, es wird aber nichts in Buffer eingeplant.

---

## Wo finde ich was?

| Was | Wo |
|---|---|
| Fertige Videos | Branch `media` → `videos/` |
| Vorrat & Status | `media` → `data/inventory.json` (`ready` · `scheduled` · `posted`) |
| Tagesberichte | `media` → `data/reports/` |
| Zahlen & Lernergebnisse | `media` → `data/performance.json`, `data/insights.json` |
| Themenliste | `media` → `data/topics.json` |
| Regeln für Inhalte | Code-Branch → `docs/STIL.md`, `docs/VERSCHWOERUNGSAKTE.md` |
| Geplante Posts | Buffer-App |
| Statistik-Dashboard | Metricool (nur lesen) |

---

## Regeln, die immer gelten

- [x] KI-Kennzeichnung bei jedem Post (TikTok + YouTube)
- [x] Nur eigene Texte und Grafiken; Fotos nur mit freier Lizenz und Quellenangabe
- [x] Höchstens 3 Videos pro Tag und Plattform, keine Reuploads, keine Fake-Interaktionen
- [x] Doppelschutz: Vorrat und Buffer werden vor jedem Post abgeglichen
- [x] Keine Schlüssel im Code (GitHub Secrets bzw. Claude-Umgebung)

> [!caution] Verschwörungsakte – Grenzen
> Theorien werden **nie als Wahrheit** erzählt: Hook → Theorie → Ursprung → Fakten-Check → „Glaubst du es?“.
> **Gesperrt:** Gesundheits- und Impfmythen, Wahlen und Politik, Leugnen realer Anschläge, Theorien gegen Gruppen (z. B. „Rothschild“, „Bevölkerungsaustausch“), Vorwürfe gegen lebende Personen.

---

## Bekannte Stolpersteine

- **YouTube-Tageslimit:** ab dem dritten Upload in 24 h kann „daily posting limit“ kommen. Der Uploader plant das betroffene Video dann am nächsten Tag neu ein.
- **Buffer Free:** höchstens 10 geplante Posts gleichzeitig, deshalb wird immer nur der nächste Tag eingeplant.
- **ElevenLabs-Kontingent:** monatlich. Ist es leer, übernimmt Piper (kostenlos) oder die Produktion pausiert bis zum Reset und läuft danach von selbst weiter.
- **Buffer-Connector in Claude:** lief zuletzt ab (401). Der Uploader nutzt einen eigenen Buffer-Schlüssel und ist nicht betroffen. Bei Bedarf neu verbinden unter claude.ai/customize/connectors.

%% Quelle dieser Übersicht: Repo-Stand 08.12.2026 (config.py SENDEPLAN, .github/workflows, docs/). Bei Änderungen am Sendeplan oder an den Workflows hier nachführen. %%
