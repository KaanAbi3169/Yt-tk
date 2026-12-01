"""Regie-Agent (Code, ohne Claude, 0 EUR): bestimmt die Sendereihenfolge der fertigen Kurzvideos nach Messwerten.

Auftrag des Inhabers 01.12.2026: mehr Agenten, Eigenanalyse. Ersetzt das Handsortieren von data/priority.json:
  1. Termingebundene Videos (content_kin/<ID>.json: gueltig_bis) zuerst, das knappste zuerst; Abgelaufene werden nicht mehr gesendet.
  2. Sonst nach Gruppen-Index: Ø Views der Gruppe relativ zum Plattform-Schnitt, mit Gewichtung zur Mitte (Shrinkage, k=4), damit
     Gruppen mit 2 Posts nicht ueberbewertet werden. Gruppen ohne Zahlen = 1,0 (neutral).
  3. Abwechslung: nie mehr als zwei Videos derselben Gruppe hintereinander.
  4. "manuell" in priority.json (Liste von IDs) bleibt vorn (Inhaber oder Tageszyklus).
"order" = erster Slot (Termine zuerst), "prime" = zweiter Slot (staerkste Gruppen zuerst, Termine mit weniger als 4 Tagen Rest ebenfalls).

    python3 -m yt_tk.regie [--dry]
"""
import json
import sys
from datetime import date, datetime
from pathlib import Path

from . import inventory

ROOT = Path(__file__).resolve().parent.parent
K = 4  # Gewicht der Mitte (wie viele "virtuelle" Posts mit Durchschnittswert)
URGENT_DAYS = 14


def _views(p: dict):
    m = p.get("7d") or p.get("24h")
    return None if not m or m.get("views") is None else float(m["views"])


def group_index(perf: list, grp_of: dict) -> dict:
    """Gruppe -> (Index, n). Index = Mittel von Views / Plattform-Schnitt, zur Mitte (1,0) gezogen."""
    by_pf = {}
    for p in perf:
        v = _views(p)
        if v is not None:
            by_pf.setdefault(p["platform"], []).append(v)
    mean = {k: sum(v) / len(v) for k, v in by_pf.items() if v}
    g = {}
    for p in perf:
        v = _views(p)
        grp = p.get("group") or grp_of.get(p["id"])
        if v is not None and grp and mean.get(p["platform"]):
            g.setdefault(grp, []).append(v / mean[p["platform"]])
    return {k: ((sum(v) + K * 1.0) / (len(v) + K), len(v)) for k, v in g.items()}


def long_id(vid: str):
    f = ROOT / "content_kin" / f"{vid}.json"
    try:
        return json.loads(f.read_text(encoding="utf-8")).get("long_id") if f.exists() else None
    except (ValueError, OSError):
        return None


def gueltig_bis(vid: str):
    f = ROOT / "content_kin" / f"{vid}.json"
    if not f.exists():
        return None
    try:
        s = json.loads(f.read_text(encoding="utf-8")).get("gueltig_bis")
        return date.fromisoformat(s) if s else None
    except (ValueError, OSError):
        return None


def spread(ids: list, grp_of: dict) -> list:
    """Hoechstens zwei gleiche Gruppen hintereinander (greedy, Reihenfolge sonst unveraendert)."""
    rest, out = list(ids), []
    while rest:
        pick = next((x for x in rest if not (len(out) >= 2 and grp_of.get(x) and grp_of.get(x) == grp_of.get(out[-1]) == grp_of.get(out[-2]))), rest[0])
        rest.remove(pick)
        out.append(pick)
    return out


def decide(inv: list, perf: list, pr: dict, today: date) -> dict:
    grp_of = {v["id"]: v.get("group") for v in inv}
    gi = group_index(perf, grp_of)
    ready = [v for v in inv if v["status"] == "ready" and v["format"] != "lang" and v.get("title_tiktok")]
    rows, expired = [], []
    by_id = {v["id"]: v for v in inv}
    for v in ready:
        lid = long_id(v["id"])  # Kapitel-Short: erst senden, wenn das Langvideo veroeffentlicht ist (Status posted oder Slot vorbei)
        if lid:
            lv = by_id.get(lid) or {}
            if not (lv.get("status") == "posted" or (lv.get("due") and datetime.fromisoformat(lv["due"]).date() < today)):
                continue
        gb = gueltig_bis(v["id"])
        left = (gb - today).days if gb else None
        if left is not None and left < 0:
            expired.append(v["id"])
            continue
        idx = gi.get(v.get("group"), (1.0, 0))[0]
        rows.append({"id": v["id"], "group": v.get("group"), "idx": idx, "left": left})
    urgent = sorted([r for r in rows if r["left"] is not None and r["left"] <= URGENT_DAYS], key=lambda r: (r["left"], r["id"]))
    rest = sorted([r for r in rows if r not in urgent], key=lambda r: (-r["idx"], r["id"]))
    manual = [x for x in pr.get("manuell", []) if x in {r["id"] for r in rows}]
    order_ids = manual + [r["id"] for r in urgent if r["id"] not in manual] + [r["id"] for r in rest if r["id"] not in manual]
    prime_first = [r["id"] for r in urgent if r["left"] <= 4]
    prime_ids = manual + [x for x in prime_first if x not in manual]
    prime_ids += [r["id"] for r in sorted(rows, key=lambda r: (-r["idx"], r["id"])) if r["id"] not in prime_ids]
    known = set(order_ids) | set(expired)
    tail = [x for x in pr.get("order", []) if x not in known and x not in {v["id"] for v in ready}]
    tail_p = [x for x in pr.get("prime", []) if x not in set(prime_ids) | set(expired) and x not in {v["id"] for v in ready}]
    return {"order": spread(order_ids, grp_of) + tail, "prime": spread(prime_ids, grp_of) + tail_p, "manuell": manual,
            "rows": rows, "expired": expired, "gi": gi}


def duration_classes(inv: list, perf: list) -> list:
    """Ø Views je Plattform nach Laengenklasse (bis 50 s, 51 bis 65 s, ueber 65 s). Grundlage fuer die Entscheidung, ob 70 bis 75 s
    (Vorlage des Inhabers 30.11.) besser oder schlechter laeuft als die kuerzeren Videos (Quellen sehen 30 bis 60 s als Richtwert)."""
    dur = {v["id"]: v.get("duration") for v in inv}
    cls = lambda x: "bis 50 s" if x <= 50 else ("51 bis 65 s" if x <= 65 else "ueber 65 s")
    g = {}
    for p in perf:
        v, dd = _views(p), dur.get(p["id"])
        if v is not None and dd and p.get("format") != "lang":
            g.setdefault((p["platform"], cls(float(dd))), []).append(v)
    return [{"platform": k[0], "klasse": k[1], "n": len(v), "avg": round(sum(v) / len(v))} for k, v in sorted(g.items())]


def kinetic_vs_alt(perf: list) -> list:
    """V-040 (Inhaber 01.12.2026): Kinetic (IDs N und E) gegen den alten Stil nur mit 7-Tage-Werten, Entscheidung erst ab n=10 je Plattform und Stil.
    24-Stunden-Werte werden nicht gezaehlt (neue Posts haben nur diese und verzerren den Vergleich)."""
    g = {}
    for p in perf:
        m = p.get("7d")
        if m and m.get("views") is not None and p.get("format") != "lang":
            art = "Kinetic" if p["id"][:1] in "NE" else "alt"
            g.setdefault((p["platform"], art), []).append(float(m["views"]))
    return [{"platform": k[0], "art": k[1], "n": len(v), "avg": round(sum(v) / len(v))} for k, v in sorted(g.items())]


def report(day: str, d: dict) -> str:
    L = [f"# Regie {day}", "", "Sendereihenfolge der fertigen Kurzvideos (Code, ohne Claude). Regeln: `yt_tk/regie.py`.", "",
         "## Gruppen-Index (Ø Views relativ zum Plattform-Schnitt, zur Mitte gezogen)", "| Gruppe | Posts | Index |", "|---|---|---|"]
    L += [f"| {k} | {n} | {i:.2f} |" for k, (i, n) in sorted(d["gi"].items(), key=lambda kv: -kv[1][0])]
    L += ["", "## Reihenfolge erster Slot (order)", "| Platz | Video | Gruppe | Index | Tage bis Ablauf |", "|---|---|---|---|---|"]
    by = {r["id"]: r for r in d["rows"]}
    for i, x in enumerate([x for x in d["order"] if x in by][:20], 1):
        r = by[x]
        L.append(f"| {i} | {x} | {r['group']} | {r['idx']:.2f} | {r['left'] if r['left'] is not None else '–'} |")
    L += ["", "## Laengenklassen (Ø Views, Stand der Zahlen: 7 Tage sonst 24 h; ab n=5 je Zeile lesbar)", "| Plattform | Klasse | Posts | Ø Views |", "|---|---|---|---|"]
    L += [f"| {r['platform']} | {r['klasse']} | {r['n']} | {r['avg']} |" for r in d.get("dur", [])] or ["| – | – | 0 | n/a |"]
    L += ["", "## Kinetic gegen alt (V-040: nur 7-Tage-Werte, Entscheidung erst ab n=10 je Zeile)", "| Plattform | Stil | Posts mit 7-Tage-Wert | Ø Views | Urteil |", "|---|---|---|---|---|"]
    kv = d.get("kv", [])
    L += [f"| {r['platform']} | {r['art']} | {r['n']} | {r['avg']} | {'n<10, keine Entscheidung' if r['n'] < 10 else 'lesbar'} |" for r in kv] or ["| – | – | 0 | n/a | – |"]
    L += ["", f"Abgelaufen (werden nicht mehr gesendet): {', '.join(d['expired']) or '–'}",
          f"Manuell vorn: {', '.join(d['manuell']) or '–'}", ""]
    return "\n".join(L)


def main(argv: list) -> int:
    today = datetime.now(inventory.TZ).date()
    inv = inventory._load("inventory.json", {"videos": []})["videos"]
    perf = inventory._load("performance.json", {"posts": []})["posts"]
    pr = inventory._load("priority.json", {"order": [], "prime": []})
    d = decide(inv, perf, pr, today)
    d["dur"] = duration_classes(inv, perf)
    d["kv"] = kinetic_vs_alt(perf)
    rep = report(today.isoformat(), d)
    print(rep)
    if "--dry" not in argv:
        pr.update({"order": d["order"], "prime": d["prime"], "manuell": d["manuell"],
                   "hinweis": "Regie-Agent (yt_tk/regie.py, 01.12.2026): Termine zuerst, dann Gruppen-Index, Abwechslung; 'manuell' bleibt vorn."})
        inventory._save("priority.json", pr)
        p = inventory._p(f"reports/regie-{today.isoformat()}.md")
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(rep, encoding="utf-8")
        print("priority.json geschrieben (Sync durch den aufrufenden Lauf).")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
