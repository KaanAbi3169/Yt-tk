#!/usr/bin/env python3
"""Macht eine AutoClip-Installation (github.com/zhouxiaoka/autoclip) deutsch.

Aufruf:  python3 deutsch_machen.py <pfad/zu/autoclip>

Was passiert (mehrfach ausführbar, ändert nichts doppelt):
1. Oberfläche: fehlende deutsche Texte in frontend/src/i18n/locales/de.json ergänzen.
2. Standardsprache: wenn Browser/System keine bekannte Sprache meldet, Deutsch statt Englisch.
3. KI-Prompts: an jede Datei in backend/prompt/ eine Anweisung anhängen, dass Titel,
   Themen, Begründungen usw. auf Deutsch ausgegeben werden.
4. Fehler- und Statusmeldungen des Backends (503 Texte aus backend_meldungen_de.json)
   direkt im Python-Code durch die deutsche Fassung ersetzen. Die 41 Meldungen in
   backend/core/failure_messages.json bleiben, die übersetzt die Oberfläche schon selbst.
"""
import json
import sys
from pathlib import Path

HIER = Path(__file__).resolve().parent
MARKER = "## 输出语言 / Ausgabesprache (verbindlich)"


def oberflaeche(root: Path) -> int:
    pfad = root / "frontend/src/i18n/locales/de.json"
    de = json.loads(pfad.read_text(encoding="utf-8"))
    neu = json.loads((HIER / "ui_de.json").read_text(encoding="utf-8"))
    n = 0
    for key, text in neu.items():
        if key in de and de[key] != text:
            de[key] = text
            n += 1
    pfad.write_text(json.dumps(de, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return n


def standardsprache(root: Path) -> bool:
    pfad = root / "frontend/src/i18n/language.ts"
    src = pfad.read_text(encoding="utf-8")
    alt = "    if (supportedLanguages.includes(base as Language)) return base as Language\n  }\n  return 'en'\n}"
    if alt not in src:
        return False
    pfad.write_text(src.replace(alt, alt[:-len("'en'\n}")] + "'de'\n}"), encoding="utf-8")
    return True


def prompts(root: Path) -> int:
    zusatz = (HIER / "prompt_zusatz_de.txt").read_text(encoding="utf-8")
    n = 0
    for datei in sorted((root / "backend/prompt").rglob("*.txt")):
        text = datei.read_text(encoding="utf-8")
        if MARKER in text:
            continue
        datei.write_text(text.rstrip() + "\n" + zusatz, encoding="utf-8")
        n += 1
    return n


def meldungen(root: Path) -> int:
    tabelle = json.loads((HIER / "backend_meldungen_de.json").read_text(encoding="utf-8"))
    n = 0
    for datei in sorted((root / "backend").rglob("*.py")):
        if "tests" in datei.parts:
            continue
        text = alt = datei.read_text(encoding="utf-8")
        for zh, de in tabelle.items():
            for q in ('"', "'"):
                if q + zh + q in text and q not in de:
                    n += text.count(q + zh + q)
                    text = text.replace(q + zh + q, q + de + q)
        if text != alt:
            datei.write_text(text, encoding="utf-8")
    # Die Oberfläche erkennt diese Meldung am Text: deutsche Fassung zusätzlich erkennen.
    pfad = root / "frontend/src/utils/subtitleFailure.ts"
    if pfad.exists():
        src = pfad.read_text(encoding="utf-8")
        alt_check = "if (text.includes('字幕文件不存在'))"
        if alt_check in src:
            pfad.write_text(src.replace(alt_check, "if (text.includes('字幕文件不存在') || text.includes('Untertiteldatei existiert nicht'))"), encoding="utf-8")
    return n


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit("Aufruf: python3 deutsch_machen.py <pfad/zu/autoclip>")
    root = Path(sys.argv[1]).resolve()
    if not (root / "backend/prompt").is_dir():
        sys.exit(f"{root} sieht nicht nach einem AutoClip-Ordner aus (backend/prompt fehlt).")
    print(f"Oberfläche: {oberflaeche(root)} Texte übersetzt")
    print("Standardsprache Deutsch:", "ja" if standardsprache(root) else "schon gesetzt / nicht gefunden")
    print(f"KI-Prompts auf Deutsch umgestellt: {prompts(root)} Dateien")
    print(f"Backend-Meldungen übersetzt: {meldungen(root)} Stellen")


if __name__ == "__main__":
    main()
