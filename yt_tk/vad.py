"""Sprechpausen mit earshot (pykeio/earshot, Apache-2.0, reines Rust, Python-Paket 'earshot'): streaming Voice Activity Detection,
16-ms-Bloecke bei 16 kHz mono. Wird vom SFX-Baustein genutzt, damit Effekte in Sprechpausen statt mitten im Wort landen.
Ist earshot nicht installiert oder schlaegt etwas fehl, kommt eine leere Liste zurueck: der Bau laeuft dann ohne Pausenanpassung."""
from __future__ import annotations

import subprocess
from pathlib import Path

FRAME = 256          # 16 ms bei 16 kHz
SCHWELLE = 0.5       # laut Dokumentation von earshot der Standardwert


def pausen(audio: Path, min_luecke: float = 0.2) -> list:
    """Liste (start, ende) in Sekunden: Stellen ohne Sprache, mindestens min_luecke lang (nicht am Anfang und Ende)."""
    try:
        import array
        import earshot
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(audio), "-ar", "16000", "-ac", "1", "-f", "s16le", "-"],
                             capture_output=True, check=True).stdout
        a = array.array("h")
        a.frombytes(raw[:len(raw) // 2 * 2])
        det = earshot.Detector()
        sprache = [det.predict_i16(a[i:i + FRAME]) > SCHWELLE for i in range(0, len(a) - FRAME + 1, FRAME)]
    except Exception as e:  # earshot fehlt oder Audio nicht lesbar: ohne Pausen weiterbauen
        print(f"VAD uebersprungen: {e!r}"[:160], flush=True)
        return []
    t = FRAME / 16000
    segs, st = [], None
    for i, v in enumerate(sprache):
        if v and st is None:
            st = i
        elif not v and st is not None:
            segs.append((st * t, i * t))
            st = None
    if st is not None:
        segs.append((st * t, len(sprache) * t))
    return [(segs[i][1], segs[i + 1][0]) for i in range(len(segs) - 1) if segs[i + 1][0] - segs[i][1] >= min_luecke]
