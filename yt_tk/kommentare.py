"""Kommentar-Auswertung (Comment Miner, Auftrag des Inhabers 30.11.2026, nur YouTube), ohne Claude, 0 EUR.

Liest die oeffentlichen Kommentare unserer YouTube-Videos ueber die offizielle YouTube Data API v3 (Schluessel YOUTUBE_API_KEY,
commentThreads.list kostet 1 Einheit je Video). Es werden keine Namen oder Konto-IDs gespeichert, nur Text (gekuerzt) und Likes.
Ergebnis: data/comments.json und data/reports/comments-<Datum>.md mit Fragen und Themenwuenschen (Futter fuer die Themenwahl) und
Spam-Verdacht (nur Bericht, es wird nichts geloescht oder beantwortet). Antworten auf Kommentare und TikTok-Kommentare
sind mit den freigegebenen Zugaengen nicht moeglich (siehe docs/PLAN_TEAM.md).

    python3 -m yt_tk.kommentare [--dry]
"""
import re
import sys
from datetime import datetime

from . import inventory, patterns

SPAM = re.compile(r"https?://|www\.|t\.me|telegram|whatsapp|krypto|bitcoin|gratis|verdien\w*|\bgewinn\w*|dm me|check my", re.I)
WUNSCH = re.compile(r"(mach|machst|macht|zeig|zeigt|erkl[aä]r\w*|kannst du|k[oö]nnt ihr|bitte).{0,40}(video|thema|mal|n[aä]chste)", re.I)
MAXC = 100  # Kommentare je Video (2 Seiten zu 50 braeuchten 2 Einheiten, 1 reicht fuer die neuesten 50)


def classify(text: str) -> list:
    t = []
    if "?" in text:
        t.append("frage")
    if WUNSCH.search(text):
        t.append("wunsch")
    if SPAM.search(text):
        t.append("spam")
    return t


def fetch(vid: str) -> list:
    try:
        d = patterns.get("commentThreads", {"part": "snippet", "videoId": vid, "maxResults": 50, "order": "time",
                                             "textFormat": "plainText"}, 1)
    except patterns.ApiError as e:
        if "commentsDisabled" in str(e) or "HTTP 404" in str(e):  # andere 403 (Kontingent, Schluessel) melden wir
            return []
        raise
    out = []
    for it in d.get("items", []):
        s = it["snippet"]["topLevelComment"]["snippet"]
        out.append({"text": re.sub(r"\s+", " ", s.get("textDisplay", ""))[:200], "likes": int(s.get("likeCount", 0)),
                    "replies": int(it["snippet"].get("totalReplyCount", 0))})
    return out


def build(videos: list, getter=fetch) -> list:
    res = []
    for v in videos:
        cs = getter(v["yt_id"])
        row = {"yt_id": v["yt_id"], "id": v.get("id", "–"), "title": v.get("title", "")[:70], "n": len(cs),
               "fragen": [], "wuensche": [], "spam": 0}
        for c in cs:
            k = classify(c["text"])
            if "spam" in k:
                row["spam"] += 1
            elif "frage" in k:
                row["fragen"].append({"text": c["text"], "likes": c["likes"]})
            if "wunsch" in k and "spam" not in k:
                row["wuensche"].append({"text": c["text"], "likes": c["likes"]})
        res.append(row)
    return res


def report(day: str, rows: list) -> str:
    tot = sum(r["n"] for r in rows)
    L = [f"# Kommentare YouTube {day}", "",
         "Quelle: YouTube Data API (commentThreads, neueste 50 je Video), keine Namen gespeichert. Nur Bericht, keine Antworten, kein Loeschen.", "",
         f"- Videos gelesen: {len(rows)}, Kommentare gesamt: {tot}, Spam-Verdacht: {sum(r['spam'] for r in rows)}", ""]
    q = [(f["likes"], r["id"], f["text"]) for r in rows for f in r["fragen"]]
    w = [(f["likes"], r["id"], f["text"]) for r in rows for f in r["wuensche"]]
    L.append("## Fragen der Zuschauer (Likes, Video)")
    L += [f"- {n} Likes · {i} · {t}" for n, i, t in sorted(q, reverse=True)[:15]] or ["- keine"]
    L += ["", "## Themenwuensche"]
    L += [f"- {n} Likes · {i} · {t}" for n, i, t in sorted(w, reverse=True)[:15]] or ["- keine"]
    L += ["", "## Je Video", "| Video | Kommentare | Fragen | Spam |", "|---|---|---|---|"]
    L += [f"| {r['id']} | {r['n']} | {len(r['fragen'])} | {r['spam']} |" for r in rows if r["n"]] or ["| – | 0 | 0 | 0 |"]
    return "\n".join(L) + "\n"


def main(argv: list) -> int:
    day = datetime.now(inventory.TZ).date().isoformat()
    ret = inventory._load("retention.json", {"videos": []}).get("videos", [])
    vids = [v for v in ret if v.get("yt_id")]
    if not vids:
        print("Keine YouTube-IDs in retention.json (n/a).")
        return 0
    try:
        rows = build(vids)
    except patterns.ApiError as e:
        print("FEHLER:", e)
        return 1
    rep = report(day, rows)
    print(rep)
    print(f"Kontingent: {patterns.Quota.used} Einheiten (Tageslimit 10 000)")
    if "--dry" not in argv:
        p = inventory._p(f"reports/comments-{day}.md")
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(rep, encoding="utf-8")
        inventory._save("comments.json", {"date": day, "videos": rows})
        print(inventory.sync(f"Kommentare {day}"))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
