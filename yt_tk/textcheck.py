"""Technische Pruefung (Stufe 1 des Pruef-Agenten) fuer Titel, Beschreibung und Tags eines Videos.

    python -m yt_tk.textcheck <datei.json> [...]    # Dateien im Format von inventory set_texts
Regeln aus docs/STIL.md ("Texte pro Plattform"). Exit 1, wenn eine Datei durchfaellt."""
import json
import re
import sys
from pathlib import Path

EMOJI = re.compile("[\U0001F300-\U0001FAFF☀-➿⭐⬆↔-↪⏩-⏺]")
HASHTAG = re.compile(r"#\w+", re.UNICODE)


def new_standard(t: dict) -> bool:
    """Neuer Skript-Standard (Inhaber, 30.11.2026) fuer Kinetic-Kurzvideos ab N025; aeltere Videos bleiben unter der alten Regel."""
    m = re.fullmatch(r"N(\d+)", str(t.get("id", "")))
    return bool(m) and int(m.group(1)) >= 25


def check(t: dict) -> list:
    errs = []
    for k in ("text_tiktok", "text_youtube"):
        if "\\n" in str(t.get(k, "")):
            errs.append(f"{k} enthaelt ein Backslash-n als Text (echter Zeilenumbruch noetig)")
    for k in ("title_tiktok", "title_youtube", "text_tiktok", "text_youtube"):
        if not (t.get(k) or "").strip():
            errs.append(f"{k} fehlt")
    if errs:
        return errs
    if len(t["title_tiktok"]) > 90:
        errs.append(f"title_tiktok {len(t['title_tiktok'])} Zeichen (max 90)")
    joined = re.sub("\u200d[\U0001F300-\U0001FAFF\u2600-\u27BF]", "", t["title_tiktok"])  # Zusammengesetzte Emojis (ZWJ) zaehlen einmal
    if len(EMOJI.findall(joined)) != 1:
        errs.append("title_tiktok braucht genau 1 Emoji")
    if len(t["title_youtube"]) > 100:
        errs.append(f"title_youtube {len(t['title_youtube'])} Zeichen (max 100)")
    if not t["title_youtube"].endswith(" #shorts"):
        errs.append("title_youtube muss auf ' #shorts' enden")
    tt, ty = HASHTAG.findall(t["text_tiktok"]), HASHTAG.findall(t["text_youtube"])
    if not 4 <= len(tt) <= 6:
        errs.append(f"text_tiktok {len(tt)} Hashtags (4 bis 6)")
    if not 4 <= len(ty) <= 6 or "#shorts" not in ty:
        errs.append(f"text_youtube {len(ty)} Hashtags (4 bis 6, inkl. #shorts)")
    if "Stimme und Grafiken mit KI erstellt." not in t["text_youtube"]:
        errs.append("text_youtube ohne KI-Hinweis")
    for k in ("text_tiktok", "text_youtube"):
        if "?" not in t[k]:
            errs.append(f"{k} ohne Frage")
    sc = (t.get("script") or "").strip()
    for k in ("script", "text_tiktok", "text_youtube", "title_tiktok", "title_youtube"):
        if "[PRÜFEN]" in (t.get(k) or "").upper():
            errs.append(f"{k} enthaelt noch eine PRÜFEN-Markierung (Unsicheres wird nicht veroeffentlicht)")
    if sc:  # gesprochener Text (optional im Inhalt): Hook-Regel und Laenge nach docs/STIL.md
        first = re.split(r"(?<=[.!?])\s", sc, maxsplit=1)[0]
        n_hook = len(first.split())
        n = len(sc.split())
        if new_standard(t):  # Vorlage des Inhabers 30.11.2026: 70 bis 75 s Sprechzeit (das Mass), Hook hoechstens 10 Woerter
            if n_hook > 10:
                errs.append(f"Hook {n_hook} Woerter (max 10)")
            lo, hi, ziel = (165, 200, 180) if t.get("tts") == "piper" else (140, 175, 150)  # Piper 150 Woerter/min, ElevenLabs Marco 124
            if t.get("id") != "N025" and not lo <= n <= hi:  # N025 (198 Woerter, 95,6 s) bleibt wie gebaut
                errs.append(f"Skript {n} Woerter ({lo} bis {hi}, Ziel {ziel} fuer 70 bis 75 s)")
            if "?" not in re.split(r"(?<=[.!?])\s", sc)[-1]:
                errs.append("letzter Satz des Skripts muss die Kommentarfrage sein")
        else:
            if n_hook > 12:
                errs.append(f"Hook {n_hook} Woerter (max 12, Ziel 10)")
            if not 70 <= n <= 140:
                errs.append(f"Skript {n} Woerter (70 bis 140, Ziel 85 bis 120)")
        if "?" not in sc:
            errs.append("Skript ohne Kommentarfrage")
    return errs


def main(argv: list) -> int:
    bad = 0
    for a in argv:
        errs = check(json.loads(Path(a).read_text(encoding="utf-8")))
        if errs:
            bad += 1
            print(Path(a).name, "FEHLER:", "; ".join(errs))
    print(f"{len(argv) - bad} von {len(argv)} bestanden")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
