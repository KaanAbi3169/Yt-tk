"""Taegliche Selbstpruefung des Systems (ohne Claude): findet Fehler, bevor sie Posts kosten.

    python -m yt_tk.selfcheck            # prueft Code und Inventar, schreibt data/reports/selfcheck-<Tag>.md
    python -m yt_tk.selfcheck --dry      # nur anzeigen

Ergebnis je Pruefung: OK, WARN oder FEHLER. Exit 1 nur bei FEHLER. Die Claude-Routine liest den Bericht jeden Morgen,
behebt Fehler (Stufe A, mit Dry-Run) und schlaegt Optimierungen vor (docs/ROUTINE_CODEREVIEW.md im Repo passiv-einkommen)."""
import importlib
import json
import pkgutil
import sys
from datetime import datetime, timedelta
from pathlib import Path

from . import inventory, textcheck

R = []  # (Stufe, Text)


def add(level: str, msg: str) -> None:
    R.append((level, msg))


def check_modules() -> None:
    import yt_tk
    bad = []
    for m in pkgutil.iter_modules(yt_tk.__path__):
        try:
            importlib.import_module(f"yt_tk.{m.name}")
        except Exception as e:
            bad.append(f"{m.name}: {type(e).__name__} {str(e)[:80]}")
    add("FEHLER" if bad else "OK", "Module importierbar" if not bad else "Importfehler: " + "; ".join(bad))


def check_inventory(inv: list) -> None:
    ids = [v["id"] for v in inv]
    dup = sorted({i for i in ids if ids.count(i) > 1})
    add("FEHLER" if dup else "OK", f"IDs eindeutig ({len(ids)} Videos)" if not dup else f"Doppelte IDs: {dup}")
    miss = []
    for v in inv:
        st = v["status"]
        if st in ("scheduled", "posted") and not (v.get("due") and v.get("buffer")):
            miss.append(f"{v['id']} ohne due/buffer")
        if st in ("ready", "backup") and not v.get("video_url"):
            miss.append(f"{v['id']} ohne video_url")
    add("FEHLER" if miss else "OK", "Pflichtfelder vorhanden" if not miss else "Pflichtfelder fehlen: " + "; ".join(miss[:6]))
    bad = []
    for v in inv:
        if v["status"] in ("ready", "backup") and v["format"] != "lang":
            t = {k: v.get(k) for k in ("title_tiktok", "title_youtube", "text_tiktok", "text_youtube")}
            if not all(t.values()):
                bad.append(f"{v['id']} Texte fehlen")
            else:
                e = textcheck.check(t)
                if e:
                    bad.append(f"{v['id']} {e[0]}")
    add("WARN" if bad else "OK", "Texte der Shorts regelkonform" if not bad else f"{len(bad)} Videos mit Textproblem: " + "; ".join(bad[:5]))
    longs = [v for v in inv if v["format"] == "lang" and v["status"] in ("ready", "scheduled")]
    short_long = [v["id"] for v in longs if (v.get("duration") or 0) < 600]
    add("FEHLER" if short_long else "OK", f"Langvideos mindestens 10 Minuten ({len(longs)})" if not short_long else f"Langvideo unter 10 Minuten: {short_long}")


def check_plan(inv_ok: bool) -> None:
    today = datetime.now(inventory.TZ).date()
    problems, n = [], 0
    for k in range(0, 4):
        day = (today + timedelta(days=k)).isoformat()
        try:
            posts = inventory.plan(day)
        except Exception as e:
            problems.append(f"{day}: plan() Fehler {type(e).__name__} {str(e)[:60]}")
            continue
        n += len(posts)
        ids = [p["id"] for p in posts]
        if len(ids) != len(set(ids)):
            problems.append(f"{day}: dasselbe Video zweimal geplant")
        slots = [p["dueAt"] for p in posts]
        if len(slots) != len(set(slots)):
            problems.append(f"{day}: zwei Posts im selben Slot")
        for p in posts:
            if p.get("needs_texts"):
                problems.append(f"{day}: {p['id']} braucht Texte")
    add("FEHLER" if problems else "OK", f"Plan der naechsten 4 Tage stimmig ({n} Posts)" if not problems else "Plan: " + "; ".join(problems))


def stock_days(n: int, start, long_dates: set) -> int:
    """Wie viele Tage ab start reicht ein Vorrat von n Kurzvideos nach dem Sendeplan (Mo bis Fr zwei, Sa und So eins,
    an Tagen mit Langvideo eins)? Simulation statt fester Rate."""
    from datetime import timedelta
    days, d = 0, start
    while n > 0 and days < 90:
        k = 1 if d.weekday() >= 5 or d.isoformat() in long_dates else 2
        n -= k
        days += 1
        d += timedelta(days=1)
    return days


def check_stock(inv: list) -> None:
    from datetime import timedelta
    usable = [v for v in inv if v["format"] != "lang" and v["status"] in ("ready", "backup") and v.get("title_tiktok")]
    today = inventory.now().date()
    longs = [v for v in inv if v["format"] == "lang" and v["status"] in ("ready", "scheduled") and v.get("due", "9") >= today.isoformat()]
    long_dates = {v["due"][:10] for v in longs if v.get("due")}
    days = stock_days(len(usable), today + timedelta(days=1), long_dates)
    add("WARN" if days < 14 else "OK", f"Short-Vorrat {len(usable)} Videos = {days} Tage nach Sendeplan (Notvorrat 14 Tage)")
    nxt = [v for v in longs if v.get("due", "9")[:10] <= (today + timedelta(days=7)).isoformat()]
    ready = [v for v in inv if v["format"] == "lang" and v["status"] == "ready"]
    add("WARN" if len(nxt) + len(ready) < 1 else "OK",
        f"Langvideos: {len(nxt)} in den naechsten 7 Tagen eingeplant, {len(ready)} bereit (Slots Mi, Do, Fr, ein neues pro Woche genuegt)")


def check_3d(inv: list) -> None:
    """3D-Videos: Texte und Szenenbaukasten gueltig, Pins zeigen auf vorhandene Videos ohne Doppelbelegung, Bilder vorhanden."""
    from . import kitcheck, textcheck
    base = Path(__file__).resolve().parent.parent
    bad, n = [], 0
    for f in sorted((base / "content3d").glob("*.json")):
        n += 1
        cfg = json.loads(f.read_text(encoding="utf-8"))
        errs = textcheck.check(cfg)
        if not (base / "render3d" / "scenes" / f"{cfg.get('scene')}.js").exists():
            errs.append("Szene fehlt")
        if cfg.get("scene") == "kit":
            errs += kitcheck.check(cfg)[0]
        if errs:
            bad.append(f"{f.stem}: " + ", ".join(errs)[:120])
    add("FEHLER" if bad else "OK", f"3D-Inhalte gueltig ({n})" if not bad else "3D-Inhalte fehlerhaft: " + "; ".join(bad))
    from . import kinetic
    kbad, kn = [], 0
    for f in sorted((base / "content_kin").glob("*.json")):  # alle Kinetic-Inhalte (Kurz und Lang) gegen die aktuelle Pruefung
        kn += 1
        c = json.loads(f.read_text(encoding="utf-8"))
        e = kinetic.check_long(c) if "blocks" in c else kinetic.check_content(c)
        if e:
            kbad.append(f"{f.stem}: " + ", ".join(e)[:100])
    add("FEHLER" if kbad else "OK", f"Kinetic-Inhalte gueltig ({kn})" if not kbad else "Kinetic-Inhalte fehlerhaft: " + "; ".join(kbad))
    from . import doku
    dbad, dn = [], 0
    for f in sorted((base / "content_doku").glob("E*.json")):
        dn += 1
        e = doku.check_content(json.loads(f.read_text(encoding="utf-8")))
        if e:
            dbad.append(f"{f.stem}: " + ", ".join(e)[:160])
    add("FEHLER" if dbad else "OK", f"Doku-Inhalte gueltig ({dn})" if not dbad else "Doku-Inhalte fehlerhaft: " + "; ".join(dbad))
    pins = inventory._load("pins.json", {"pins": []}).get("pins", [])
    today = datetime.now(inventory.TZ).date().isoformat()
    byid = {v["id"]: v for v in inv}
    seen, perr = set(), []
    for p in pins:
        if p["day"] < today:
            continue
        key = (p["day"], p["time"], p["platform"])
        v = byid.get(p["id"])
        if key in seen:
            perr.append(f"doppelt {key}")
        seen.add(key)
        if not v or not v.get("video_url") or v["status"] in ("failed", "deleted", "archived"):
            perr.append(f"{p['id']} nicht verfuegbar")
    add("FEHLER" if perr else "OK", "Pins stimmig" if not perr else "Pins fehlerhaft: " + "; ".join(perr))


def main(argv: list) -> int:
    inv = inventory._load("inventory.json", {"videos": []})["videos"]
    check_modules()
    check_inventory(inv)
    check_plan(True)
    check_stock(inv)
    check_3d(inv)
    day = datetime.now(inventory.TZ).date().isoformat()
    n = {k: sum(1 for l, _ in R if l == k) for k in ("FEHLER", "WARN", "OK")}
    L = [f"# Selbstpruefung {day}", "", f"{n['FEHLER']} Fehler, {n['WARN']} Warnungen, {n['OK']} in Ordnung", ""]
    L += [f"- **{l}**: {m}" for l, m in R]
    rep = "\n".join(L) + "\n"
    print(rep)
    import os
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write(rep)
    if "--dry" not in argv:
        p = inventory._p(f"reports/selfcheck-{day}.md")
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(rep, encoding="utf-8")
        inventory.sync(f"Selbstpruefung {day}")
    return 1 if n["FEHLER"] else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
