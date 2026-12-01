#!/usr/bin/env python3
"""Fertigen AutoClip-Clip in die TikTok/YouTube-Automatisierung geben und HEUTE einplanen.

    YTTK_DATA=<media-Checkout> python3 tools/clip_einplanen.py <clip.mp4> <texte.json> [--time 20:00] [--day JJJJ-MM-TT] [--dry]

texte.json: {"topic": "...", "title_tiktok": "...", "title_youtube": "... #shorts",
             "text_tiktok": "... #hashtags", "text_youtube": "..."}

Was passiert:
1. Neue ID C001, C002, ... ; Video nach videos/<ID>.mp4 im media-Branch (über 95 MB wird verkleinert, GitHub-Limit 100 MB).
2. Eintrag im Inventar mit Status "clip": die normale Tagesplanung nimmt ihn NIE von selbst (nur "ready"/"backup").
3. Feste Termine in data/pins.json: TikTok und YouTube am Tag um die Uhrzeit.
4. Daten committen und pushen (inventory.sync). Danach den Uploader starten (live, --day), der plant über Buffer.

Der media-Checkout darf sparse sein (nur data/): `git clone --depth 1 --filter=blob:none --sparse -b media <repo> media`.
"""
import json
import shutil
import subprocess
import sys
from datetime import date, datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from yt_tk import config, inventory  # noqa: E402

FORMAT = "waswaerewenn"  # nur für die YouTube-Kategorie (24 Unterhaltung); Planung läuft ausschließlich über Pins
MAX_BYTES = 95 * 1024 * 1024


def _arg(argv, name, default=None):
    return argv[argv.index(name) + 1] if name in argv else default


def next_id(videos) -> str:
    nums = [int(v["id"][1:]) for v in videos if v["id"].startswith("C") and v["id"][1:].isdigit()]
    return f"C{(max(nums) if nums else 0) + 1:03d}"


def shrink(src: Path, dst: Path) -> None:
    if src.stat().st_size <= MAX_BYTES:
        shutil.copyfile(src, dst)
        return
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(src)],
                               capture_output=True, text=True, check=True).stdout.strip())
    kbps = int(MAX_BYTES * 8 / 1000 / dur * 0.9) - 128
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(src), "-c:v", "libx264", "-b:v", f"{kbps}k",
                    "-maxrate", f"{kbps}k", "-bufsize", f"{2 * kbps}k", "-c:a", "aac", "-b:a", "128k",
                    "-movflags", "+faststart", str(dst)], check=True)


def main(argv) -> int:
    if len(argv) < 3:
        print(__doc__)
        return 2
    video, texts = Path(argv[1]), json.loads(Path(argv[2]).read_text(encoding="utf-8"))
    day = _arg(argv, "--day", inventory.now().date().isoformat())
    hhmm = _arg(argv, "--time", "20:00")
    dry = "--dry" in argv
    missing = [k for k in ("title_tiktok", "title_youtube", "text_tiktok", "text_youtube") if not texts.get(k)]
    if missing:
        raise SystemExit(f"Texte fehlen: {missing}")
    d = date.fromisoformat(day)
    due = datetime(d.year, d.month, d.day, *map(int, hhmm.split(":")), tzinfo=inventory.TZ)
    if due <= inventory.now() + timedelta(minutes=30):
        raise SystemExit(f"{day} {hhmm} ist zu knapp oder vorbei (Buffer braucht Vorlauf) - spätere Uhrzeit wählen.")
    if config.paused():
        raise SystemExit("PAUSE/STOP ist gesetzt - nichts eingeplant.")

    data = inventory._load("inventory.json", {"videos": []})
    vid = next_id(data["videos"])
    dst = config.DATA / "videos" / f"{vid}.mp4"
    dst.parent.mkdir(parents=True, exist_ok=True)
    shrink(video, dst)
    data["videos"].append({
        "id": vid, "format": FORMAT, "status": "clip", "source": "autoclip", "created": inventory.now().isoformat(),
        "topic": texts.get("topic", texts["title_tiktok"]), "hook_type": "clip", "series": None, "episode": None,
        "duration": texts.get("duration"), "video_url": f"{config.RAW_BASE}/videos/{vid}.mp4",
        "title_tiktok": texts["title_tiktok"], "title_youtube": texts["title_youtube"],
        "text_tiktok": texts["text_tiktok"], "text_youtube": texts["text_youtube"],
        "scenes": 1, "buffer": {}, "group": "autoclip",
    })
    inventory._save("inventory.json", data)
    pins = inventory._load("pins.json", {"pins": []})
    for pf in ("tiktok", "youtube"):
        pins["pins"].append({"id": vid, "day": day, "time": hhmm, "platform": pf})
    inventory._save("pins.json", pins)

    geplant = inventory.pinned_posts(day)
    mine = [e for e in geplant if e["id"] == vid]
    print(json.dumps({"id": vid, "day": day, "time": hhmm, "mb": round(dst.stat().st_size / 1e6, 1),
                      "uploader_sieht": [(e["platforms"][0], e["dueAt"]) for e in mine]}, ensure_ascii=False))
    if len(mine) != 2:
        raise SystemExit("Pins werden vom Uploader nicht gefunden - nichts gepusht.")
    if dry:
        print("TROCKENLAUF: nichts gepusht.")
        return 0
    print(inventory.sync(f"Clip {vid} für {day} {hhmm} eingeplant (AutoClip)"))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
