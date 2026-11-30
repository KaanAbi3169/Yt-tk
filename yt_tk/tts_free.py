"""Kostenlose Sprachausgabe (Auftrag des Inhabers 01.12.2026: freie Werkzeuge nutzen, sobald die ElevenLabs-Credits aufgebraucht sind).

Piper (lokal, ohne API, 0 EUR) mit der deutschen Stimme Thorsten (Lizenz CC0 laut Modellkarte, gelesen 18.11.2026, V-030).
Erzeugt aus content_kin/<ID>.json denselben Dateityp wie die ElevenLabs-Kette (audio/<ID>.mp3 bzw. audio/<ID>_1..3.mp3 fuer Langvideos),
die Baustufe (kin.yml) laeuft danach unveraendert.

    python3 -m yt_tk.tts_free N026 --out audio [--voice thorsten-high] [--length 1.0]
"""
import argparse
import json
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VOICES = {
    "thorsten-high": "de/de_DE/thorsten/high/de_DE-thorsten-high",
    "thorsten-medium": "de/de_DE/thorsten/medium/de_DE-thorsten-medium",
}
BASE = "https://huggingface.co/rhasspy/piper-voices/resolve/main/"


def log(msg: str) -> None:
    print(msg, flush=True)


def fetch_voice(name: str, cache: Path) -> Path:
    stem = VOICES[name]
    cache.mkdir(parents=True, exist_ok=True)
    onnx = cache / (Path(stem).name + ".onnx")
    for ext in (".onnx", ".onnx.json"):
        p = cache / (Path(stem).name + ext)
        if not p.exists():
            log(f"Lade {p.name}")
            urllib.request.urlretrieve(BASE + stem + ext, p)
    return onnx


def clean(text: str) -> str:
    t = re.sub(r"\s+", " ", text).strip()
    return t.replace("…", "...").replace("–", ", ")


def parts(cfg: dict) -> dict:
    """{Dateiname ohne Endung: Text}. Kurzvideo: ein Text. Langvideo (blocks): drei Teile."""
    if cfg.get("blocks"):
        out = {}
        for p in (1, 2, 3):
            t = " ".join(b["text"] for b in cfg["blocks"] if b.get("part") == p)
            if t:
                out[f"{cfg['id']}_{p}"] = t
        return out
    return {cfg["id"]: cfg["script"]}


def speak(text: str, model: Path, out_mp3: Path, length: float = 1.0, pause: float = 0.3) -> float:
    wav = out_mp3.with_suffix(".wav")
    subprocess.run(["piper", "--model", str(model), "--output_file", str(wav), "--length_scale", str(length),
                    "--sentence_silence", str(pause)], input=clean(text).encode(), check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(wav), "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "44100",
                    "-b:a", "128k", str(out_mp3)], check=True)
    wav.unlink()
    d = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(out_mp3)],
                       capture_output=True, text=True, check=True).stdout.strip()
    return float(d)


def main(argv: list) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("id")
    ap.add_argument("--out", default="audio")
    ap.add_argument("--voice", default="thorsten-high", choices=sorted(VOICES))
    ap.add_argument("--length", type=float, default=1.0, help="length_scale: kleiner = schneller")
    ap.add_argument("--pause", type=float, default=0.3)
    a = ap.parse_args(argv)
    cfg = json.loads((ROOT / "content_kin" / f"{a.id}.json").read_text(encoding="utf-8"))
    model = fetch_voice(a.voice, Path("/tmp/piper-voices"))
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    for name, text in parts(cfg).items():
        n = len(text.split())
        d = speak(text, model, out / f"{name}.mp3", a.length, a.pause)
        log(f"{name}: {n} Woerter, {d:.1f} s, {n / d * 60:.0f} Woerter/min, Stimme {a.voice}, Piper (kostenlos)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
