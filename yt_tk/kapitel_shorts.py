"""Kapitel-Short-Maker (Agent, Code, 0 EUR): macht aus einem Kapitel eines Kinetic-Langvideos ein Kurzvideo im neuen Skript-Standard.

Erlaubt laut Regelwerk (Ausnahme: Kapitel-Shorts aus neu gebauten Langvideos duerfen zusaetzlich als Short laufen). Die Recherche und die
Quellen stammen aus dem Langvideo, die Sprache kommt kostenlos von Piper (audio_free.yml). Hook, Open Loop und Schlussfrage schreibt der
Tageszyklus (Claude) in die Parameter, der Rest ist Code:

    python3 -m yt_tk.kapitel_shorts E006 "Steuern" N030 --hook "..." --loop "..." --frage "..." [--words 150] [--theme ice]

Szenentypen der Langvideos werden umgesetzt (kapitel faellt weg, zeit wird karten, zitat wird hook); Wortanker gibt es nicht, die
Szenen laufen ueber Anteile am Text (fallback), das ist bei gleichmaessigem Sprechtempo genau genug.
"""
import argparse
import json
import re
import sys
from pathlib import Path

from . import textcheck

ROOT = Path(__file__).resolve().parent.parent
NEVER = "^$"  # Anker, der nie passt: die Szene laeuft nach fallback


def chapters(d: dict) -> dict:
    """Kapitelname -> Liste der Bloecke (ein Kapitel beginnt mit einem Block, dessen Szenen eine kapitel-Szene enthalten oder der chapter traegt)."""
    out, cur = {}, None
    for b in d["blocks"]:
        name = b.get("chapter")
        if not name:
            for s in b["scenes"]:
                if s["type"] == "kapitel":
                    name = s["title"]
        if name:
            cur = name
        out.setdefault(cur or "Einleitung", []).append(b)
    return out


def convert(s: dict, at: str, frac: float):
    t = s["type"]
    base = {"at": at, "fallback": round(frac, 3)}
    if t == "kapitel":
        return None
    if t == "zeit":
        items = [f"{e['year']}: {e['text']}" for e in s["events"]][:5]
        return {"type": "karten", "title": s.get("title", "ABLAUF")[:40], "items": items, **base}
    if t == "zitat":
        return {"type": "hook", "text": s["text"][:60].upper(), "emoji": "💬", "hl": s.get("hl", ""), **base}
    if t in ("hook", "zahl", "karten", "vs", "balken", "foto"):
        return {**{k: v for k, v in s.items() if k not in ("w", "at", "fallback")}, **base}
    return None


def make(long_id: str, chapter: str, new_id: str, hook: str, loop: str, frage: str, words: int = 150, theme: str = "ice",
         options=None, group: str = "kin-kapitel", emoji: str = "🌍", aufloesung: str = "") -> dict:
    d = json.loads((ROOT / "content_kin" / f"{long_id}.json").read_text(encoding="utf-8"))
    ch = chapters(d)
    if chapter not in ch:
        raise SystemExit(f"Kapitel {chapter!r} nicht gefunden. Vorhanden: {', '.join(ch)}")
    blocks, n = [], 0
    for b in ch[chapter]:
        k = len(b["text"].split())
        if blocks and n + k > words:
            break
        blocks.append(b)
        n += k
    head = f"{hook} {loop}".strip()
    tail = (aufloesung.strip() + " " + frage.strip()).strip()
    total = len(head.split()) + n + len(tail.split())
    scenes = [{"type": "hook", "text": hook.upper()[:60], "emoji": "❓", "hl": ""}]
    cum = len(head.split())
    for b in blocks:
        for j, s in enumerate(b["scenes"]):
            sc = convert(s, NEVER, (cum + len(b["text"].split()) * j / max(len(b["scenes"]), 1)) / total)
            if sc:
                scenes.append(sc)
        cum += len(b["text"].split())
    scenes.append({"type": "frage", "at": NEVER, "fallback": 0.96, "text": frage.upper()[:60],
                   "options": options or ["JA", "NEIN", "WEISS NICHT"]})
    script = " ".join([head] + [b["text"] for b in blocks] + [tail])
    src = d.get("sources", [])
    cfg = {"id": new_id, "topic": f"{d['topic'].split(' (Stand')[0]}: Kapitel {chapter}", "hook_type": "Kapitel-Short", "group": group,
           "theme": theme, "music": d.get("music", "wissen"), "hl": d.get("hl", r"\d|euro|prozent"), "tts": "piper",
           "script": script, "scenes": scenes,
           "title_tiktok": f"{hook[:84]} {emoji}", "title_youtube": f"{hook[:84]} #shorts",
           "text_tiktok": f"{frage.strip()} Schreib es in die Kommentare 👇 #wissen #zahlen #fürdich #kapitel #faktencheck",
           "text_youtube": f"{head}\n\nAus unserem Langvideo „{d['title_youtube']}“ (Kapitel {chapter}). {frage.strip()} 👇\n\n"
                           f"Quellen: siehe Langvideo. Stimme und Grafiken mit KI erstellt.\n\n#shorts #wissen #zahlen #kapitel #wusstestdu",
           "sources": src, "long_id": long_id}
    if d.get("gueltig_bis"):
        cfg["gueltig_bis"] = d["gueltig_bis"]
    return cfg


def apply_spec(cfg: dict, spec: list) -> dict:
    """Ersetzt die Szenen durch eine Liste im Format der Kurzvideos (at = Regex auf das Wort); fallback wird aus der Position des ersten
    passenden Wortes im Skript berechnet, damit ein nicht erkannter Anker trotzdem an der richtigen Stelle landet."""
    words = [re.sub(r"[^\wäöüß-]", "", w.lower()) for w in cfg["script"].split()]
    out, pos = [], 0
    for sc in spec:
        sc = dict(sc)
        if out and "at" in sc:
            pat = re.compile(sc["at"], re.I)
            k = next((i for i in range(pos, len(words)) if pat.search(words[i])), None)
            if k is not None:
                sc["fallback"] = round(k / max(len(words), 1), 3)
                pos = k + 1
        out.append(sc)
    cfg["scenes"] = out
    return cfg


def main(argv: list) -> int:
    if argv and argv[0] == "spec":  # python3 -m yt_tk.kapitel_shorts spec N028 spec.json
        p = ROOT / "content_kin" / f"{argv[1]}.json"
        cfg = apply_spec(json.loads(p.read_text(encoding="utf-8")), json.loads(Path(argv[2]).read_text(encoding="utf-8")))
        p.write_text(json.dumps(cfg, ensure_ascii=False, indent=1), encoding="utf-8")
        from . import kinetic
        errs = kinetic.check_content(cfg)
        print(f"{argv[1]}: {len(cfg['scenes'])} Szenen" + (" FEHLER: " + "; ".join(errs) if errs else " ok"))
        return 1 if errs else 0
    ap = argparse.ArgumentParser()
    ap.add_argument("long_id")
    ap.add_argument("chapter")
    ap.add_argument("new_id")
    ap.add_argument("--hook", required=True)
    ap.add_argument("--loop", required=True)
    ap.add_argument("--frage", required=True)
    ap.add_argument("--words", type=int, default=150)
    ap.add_argument("--theme", default="ice")
    ap.add_argument("--aufloesung", default="")
    ap.add_argument("--emoji", default="🌍")
    a = ap.parse_args(argv)
    cfg = make(a.long_id, a.chapter, a.new_id, a.hook, a.loop, a.frage, a.words, a.theme, emoji=a.emoji, aufloesung=a.aufloesung)
    p = ROOT / "content_kin" / f"{a.new_id}.json"
    p.write_text(json.dumps(cfg, ensure_ascii=False, indent=1), encoding="utf-8")
    from . import kinetic
    errs = kinetic.check_content(cfg)
    print(f"{a.new_id}: {len(cfg['script'].split())} Woerter, {len(cfg['scenes'])} Szenen" + (" FEHLER: " + "; ".join(errs) if errs else " ok"))
    return 1 if errs else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
