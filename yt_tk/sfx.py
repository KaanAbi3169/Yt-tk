"""Soundeffekte fuer die Kinetic-Kurzvideos (Auftrag des Inhabers 01.12.2026: earshot, Real SFX, Openverse).

Quellen und Regeln:
- Openverse-API (api.openverse.org, WordPress): durchsucht frei lizenzierte Audiodateien. Es werden NUR CC0 und Public Domain genommen
  (keine Namensnennung noetig). Lizenz, Urheber und Ursprungs-Link stehen je Datei in sfx/manifest.json.
- Real SFX (Clipwing, Arbeitsweise): echte Aufnahmen statt erzeugter Toene, sparsam und zeitlich genau an Bewegungen gesetzt, leise unter der Stimme.
- earshot (yt_tk/vad.py): Effekte rutschen in die naechste Sprechpause, wenn eine innerhalb von 0,3 s liegt.

Ohne Bibliothek (Ordner sfx/ auf dem Branch media leer) baut kinetic.py wie bisher, nichts bricht.
CLI: python3 -m yt_tk.sfx fetch   (Bibliothek laden, laeuft in der Action sfx_fetch.yml)
"""
from __future__ import annotations

import json
import sys
import urllib.parse
import urllib.request
from pathlib import Path

from . import config

API = "https://api.openverse.org/v1/audio/"
# Kategorie -> Suchbegriffe (englisch, dort sind die meisten Aufnahmen) ; je Kategorie bis zu 3 Dateien
SUCHE = {"whoosh": ["whoosh", "swoosh"], "pop": ["pop click", "bubble pop"], "tick": ["tick", "clock tick"], "ding": ["ding", "bell chime"],
         "hit": ["impact hit", "thud"]}
# Szenentyp -> Kategorie (nur Uebergaenge mit Bewegung bekommen einen Effekt, nicht jede Szene)
TYP = {"hook": "whoosh", "zahl": "tick", "karten": "pop", "vs": "hit", "balken": "pop", "frage": "ding", "foto": "whoosh"}
GAIN = 0.12          # linear, etwa -18 dB, die Stimme bleibt vorn (zusaetzlich Sidechain-Kompression der Musik im Hauptfilter)
MIN_ABSTAND = 3.0    # Sekunden zwischen zwei Effekten (Real SFX: sparsam; Probebau N033 mit 1,6 s ergab 17 Effekte in 67 s, zu dicht)
SNAP = 0.3           # Sekunden: so weit darf ein Effekt in eine Sprechpause rutschen


def lib_dir() -> Path:
    return config.DATA / "sfx"


def _get(url: str, timeout: int = 40) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "yt-tk-sfx/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def fetch(per_cat: int = 3) -> int:
    """Laedt je Kategorie bis zu per_cat kurze CC0-Effekte in sfx/ und schreibt manifest.json. Rueckgabe 0, wenn mindestens eine Datei da ist."""
    d = lib_dir()
    d.mkdir(parents=True, exist_ok=True)
    mf_path = d / "manifest.json"
    mf = json.loads(mf_path.read_text(encoding="utf-8")) if mf_path.exists() else {"files": []}
    have = {f["file"] for f in mf["files"]}
    for cat, queries in SUCHE.items():
        n = sum(1 for f in mf["files"] if f["cat"] == cat)
        for q in queries:
            if n >= per_cat:
                break
            res = {}
            for lic, kat in (("cc0", "sound_effect"), ("cc0", None), ("pdm", "sound_effect"), ("pdm", None)):  # Parameter vorsichtig lockern, bis es Treffer gibt
                params = {"q": q, "license": lic, "page_size": 20}
                if kat:
                    params["category"] = kat
                try:
                    res = json.loads(_get(API + "?" + urllib.parse.urlencode(params)))
                except Exception as e:
                    print(f"Openverse '{q}' ({lic}, {kat}): {e!r}"[:200])
                    continue
                if res.get("results"):
                    break
            erg = res.get("results", [])
            print(f"Openverse '{q}': {res.get('result_count')} Treffer, {len(erg)} geliefert" + (f", erstes: dauer={erg[0].get('duration')} lizenz={erg[0].get('license')} url={str(erg[0].get('url'))[:70]}" if erg else ""))
            for it in erg:
                dur = (it.get("duration") or 0) / 1000
                if n >= per_cat:
                    break
                if not it.get("url") or not 0.15 <= dur <= 3.0 or it.get("license") not in ("cc0", "pdm"):
                    continue
                name = f"{cat}_{n + 1}.mp3"
                if name in have:
                    n += 1
                    continue
                try:
                    data = _get(it["url"])
                except Exception as e:
                    print(f"Download {it['url']}: {e!r}"[:200])
                    continue
                tmp = d / ("_tmp." + (it.get("filetype") or "mp3"))
                tmp.write_bytes(data)
                import subprocess
                r = subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(tmp), "-t", "3", "-ar", "48000", "-ac", "1", "-b:a", "128k", str(d / name)])
                tmp.unlink(missing_ok=True)
                if r.returncode != 0:
                    continue
                mf["files"].append({"file": name, "cat": cat, "title": it.get("title"), "creator": it.get("creator"), "license": it.get("license"),
                                    "source": it.get("source"), "url": it.get("foreign_landing_url") or it.get("url"), "duration": round(dur, 2)})
                have.add(name)
                n += 1
                print(f"{name}: {it.get('title')!r} ({it.get('license')}, {it.get('creator')}) {dur:.1f}s")
    mf_path.write_text(json.dumps(mf, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(mf['files'])} Effekte in der Bibliothek")
    return 0 if mf["files"] else 1


def bibliothek() -> dict:
    """Kategorie -> Liste vorhandener Dateien."""
    d, out = lib_dir(), {}
    try:
        for f in json.loads((d / "manifest.json").read_text(encoding="utf-8"))["files"]:
            p = d / f["file"]
            if p.exists():
                out.setdefault(f["cat"], []).append(p)
    except Exception:
        return {}
    return out


def cues(scenes: list, starts: list, pausen: list, lib: dict, seed: int = 0) -> list:
    """Liste (Zeit in s, Datei, Gain). Pro Szenenwechsel (nicht Szene 0) hoechstens ein Effekt, Mindestabstand MIN_ABSTAND, Datei wechselt reihum."""
    out, last, rr = [], -9.0, {}
    for i, sc in enumerate(scenes):
        if i == 0 or sc.get("auto"):
            continue
        cat = TYP.get(sc.get("type"))
        files = lib.get(cat) if cat else None
        if not files:
            continue
        t = max(0.0, starts[i] - 0.05)
        near = [a for a, b in pausen if abs(a - t) <= SNAP]   # naechste Sprechpause innerhalb SNAP: Effekt dorthin
        if near:
            t = min(near, key=lambda a: abs(a - t))
        if t - last < MIN_ABSTAND:
            continue
        k = rr.get(cat, seed) % len(files)
        rr[cat] = k + 1
        out.append((round(t, 3), files[k], GAIN))
        last = t
    return out


def main(argv: list) -> int:
    if argv and argv[0] == "fetch":
        return fetch()
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
