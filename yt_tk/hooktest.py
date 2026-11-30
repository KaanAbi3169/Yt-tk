"""Hook-Test (V-044, Inhaber 30.11.2026): Wie viele Zuschauer sind nach den ersten Sekunden noch da? Ohne Claude, 0 EUR.

Nutzt die YouTube Analytics API (vorhandener Zugang, Dimension elapsedVideoTimeRatio, Kennzahl audienceWatchRatio) je Video der
letzten 28 Tage und fasst nach Hook-Typ zusammen: Anteil der Zuschauer bei 3 Sekunden, 25 %, 50 % und 100 % der Laufzeit.
audienceWatchRatio kann ueber 1 liegen (Wiederholungen); das ist ein Messwert, kein Fehler. Gruppen mit weniger als 5 Videos
werden gekennzeichnet (n<5) und nicht bewertet.

    python3 -m yt_tk.hooktest [--dry]
"""
import statistics
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timedelta

from . import inventory, retention

MIN_VIEWS = 50  # darunter ist die Kurve zu duenn


def curve(token: str, vid: str, start: str, end: str) -> dict:
    q = urllib.parse.urlencode({"ids": f"channel=={retention.CHANNEL}", "startDate": start, "endDate": end,
                                "dimensions": "elapsedVideoTimeRatio", "metrics": "audienceWatchRatio",
                                "filters": f"video=={vid}"})
    d = retention._open(urllib.request.Request(retention.REPORTS + "?" + q, headers={"Authorization": f"Bearer {token}"}))
    return {round(float(r[0]), 2): float(r[1]) for r in d.get("rows", [])}


def at(c: dict, ratio: float):
    if not c:
        return None
    k = min(c, key=lambda x: abs(x - ratio))
    return c[k] if abs(k - ratio) <= 0.021 else None


def points(c: dict, duration):
    r3 = min(max(3.0 / float(duration), 0.01), 0.5) if duration else 0.05
    return {"s3": at(c, r3), "p25": at(c, 0.25), "p50": at(c, 0.5), "p100": at(c, 1.0)}


def summarize(rows: list) -> list:
    g = {}
    for r in rows:
        g.setdefault(r["hook"], []).append(r)
    out = []
    for k, v in sorted(g.items(), key=lambda kv: -len(kv[1])):
        def med(key):
            xs = [x[key] for x in v if x.get(key) is not None]
            return round(statistics.median(xs), 2) if xs else None
        out.append({"hook": k, "n": len(v), "s3": med("s3"), "p25": med("p25"), "p50": med("p50"), "p100": med("p100")})
    return out


def report(day: str, rows: list, groups: list) -> str:
    L = [f"# Hook-Test {day}", "", "Quelle: YouTube Analytics API (audienceWatchRatio je Videoabschnitt), letzte 28 Tage, Videos ab "
         f"{MIN_VIEWS} Aufrufen. Werte: Anteil der Zuschauer, die zu diesem Zeitpunkt noch dabei sind (1,00 = alle).", "",
         "## Nach Hook-Typ (Median)", "| Hook-Typ | Videos | bei 3 s | 25 % | 50 % | 100 % | Hinweis |", "|---|---|---|---|---|---|---|"]
    f = lambda x: "n/a" if x is None else f"{x:.2f}"
    for g in groups:
        L.append(f"| {g['hook']} | {g['n']} | {f(g['s3'])} | {f(g['p25'])} | {f(g['p50'])} | {f(g['p100'])} | "
                 f"{'n<5, nicht bewerten' if g['n'] < 5 else ''} |")
    L += ["", "## Je Video", "| Video | Hook-Typ | Aufrufe | bei 3 s | 50 % |", "|---|---|---|---|---|"]
    L += [f"| {r['id']} | {r['hook']} | {r['views']} | {f(r['s3'])} | {f(r['p50'])} |" for r in rows[:40]]
    return "\n".join(L) + "\n"


def main(argv: list) -> int:
    day = datetime.now(inventory.TZ).date()
    ret = inventory._load("retention.json", {"videos": []}).get("videos", [])
    inv = {v["id"]: v for v in inventory._load("inventory.json", {"videos": []})["videos"]}
    vids = [v for v in ret if v.get("yt_id") and v.get("views", 0) >= MIN_VIEWS and v.get("format") != "lang"]
    if not vids:
        print("Keine Videos mit genug Aufrufen (n/a).")
        return 0
    try:
        tok = retention.access_token()
        rows = []
        for v in vids:
            c = curve(tok, v["yt_id"], (day - timedelta(days=28)).isoformat(), (day - timedelta(days=1)).isoformat())
            p = points(c, inv.get(v["id"], {}).get("duration"))
            rows.append({"yt_id": v["yt_id"], "id": v["id"], "hook": v.get("hook", "–"), "views": v["views"], **p})
    except retention.RetentionError as e:
        print("FEHLER:", e)
        return 1
    rows = [r for r in rows if r["s3"] is not None]
    groups = summarize(rows)
    rep = report(day.isoformat(), rows, groups)
    print(rep)
    if "--dry" not in argv:
        p = inventory._p(f"reports/hooktest-{day.isoformat()}.md")
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(rep, encoding="utf-8")
        inventory._save("hooktest.json", {"date": day.isoformat(), "videos": rows, "groups": groups})
        print(inventory.sync(f"Hook-Test {day.isoformat()}"))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
