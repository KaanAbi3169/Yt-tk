"""Official Kraken historical OHLCVT data (support article 360047124832) + REST top-up.

The full archive is ~10 GB split into ~2 GB parts. Instead of downloading everything, the
parts are exposed as ONE seekable file over HTTP Range requests; Python's zipfile reads the
(zip64) central directory and extracts only the requested members (e.g. XBTUSD_1440.csv).
Downloaded files are cached under data/kraken/ohlcvt/ and never fetched twice.

CSV rows: timestamp, open, high, low, close, volume, trades (no header, UTC epoch seconds).
Only intervals with trades are present (gaps are NOT zero-filled).
"""
from __future__ import annotations

import hashlib
import io
import json
import urllib.request
import zipfile
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

BASE = "https://assets.kraken.com/marketing/institutions/"
FULL_PARTS = [f"{BASE}Kraken_OHLCVT_Full.zip.part{i:02d}" for i in range(5)]
FULL_SHA256 = "bc273e9027470b07d790a7fa4df9bb43f0dfc527c20c6ecae48402e123e7b1c7"   # published whole-file checksum
QUARTERLY = [f"{BASE}Kraken_OHLCVT_2026Q{q}.zip" for q in (1, 2, 3)]
ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / "data" / "kraken" / "ohlcvt"
UA = {"User-Agent": "ats-trading-system/0.2"}


class HttpRangeFile(io.RawIOBase):
    """Read-only, seekable view over one or more remote files concatenated (Range requests)."""

    def __init__(self, urls: list[str], timeout: float = 60.0):
        self.urls, self.timeout = urls, timeout
        self.sizes = [self._size(u) for u in urls]
        self.starts = [sum(self.sizes[:i]) for i in range(len(urls))]
        self.length, self.pos = sum(self.sizes), 0
        self.bytes_fetched = 0

    def _size(self, url: str) -> int:
        req = urllib.request.Request(url, method="HEAD", headers=UA)
        with urllib.request.urlopen(req, timeout=self.timeout) as r:
            return int(r.headers["Content-Length"])

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, offset, whence=io.SEEK_SET):
        self.pos = {io.SEEK_SET: offset, io.SEEK_CUR: self.pos + offset, io.SEEK_END: self.length + offset}[whence]
        return self.pos

    def readinto(self, b):
        if self.pos >= self.length:
            return 0
        want = min(len(b), self.length - self.pos)
        out, got = memoryview(b), 0
        while got < want:
            i = max(k for k, s in enumerate(self.starts) if s <= self.pos)
            local = self.pos - self.starts[i]
            n = min(want - got, self.sizes[i] - local)
            req = urllib.request.Request(self.urls[i], headers={**UA, "Range": f"bytes={local}-{local + n - 1}"})
            with urllib.request.urlopen(req, timeout=self.timeout) as r:
                if r.status != 206:
                    raise IOError(f"server ignored Range request (HTTP {r.status})")
                data = r.read()
            if len(data) != n:
                raise IOError("short range read")
            out[got:got + n] = data
            got += n
            self.pos += n
            self.bytes_fetched += n
        return got


def open_remote_zip(urls: list[str]) -> tuple[zipfile.ZipFile, HttpRangeFile]:
    raw = HttpRangeFile(urls)
    return zipfile.ZipFile(io.BufferedReader(raw, buffer_size=1 << 20)), raw


def member_name(zf: zipfile.ZipFile, altname: str, interval: int) -> str | None:
    target = f"{altname}_{interval}.csv"
    for n in zf.namelist():
        if n.rsplit("/", 1)[-1] == target:
            return n
    return None


def download_pairs(altnames: list[str], intervals: list[int], urls: list[str] | None = None,
                   cache: Path = CACHE, log=print) -> dict:
    """Extract selected pair/interval CSVs from the official archive into the cache.
    Writes a manifest with source URL, member CRC (verified by zipfile) and SHA-256 of the file."""
    cache.mkdir(parents=True, exist_ok=True)
    urls = urls or FULL_PARTS
    manifest_p = cache / "MANIFEST.json"
    manifest = json.loads(manifest_p.read_text()) if manifest_p.exists() else {}
    todo = [(a, i) for a in altnames for i in intervals if f"{a}_{i}.csv" not in manifest]
    if not todo:
        log("all requested files already cached")
        return manifest
    zf, raw = open_remote_zip(urls)
    log(f"archive {raw.length / 1e9:.2f} GB, {len(zf.namelist())} members")
    for a, i in todo:
        name = member_name(zf, a, i)
        if name is None:
            log(f"  {a}_{i}: not in archive")
            manifest[f"{a}_{i}.csv"] = {"missing": True, "source": urls[0]}
            continue
        data = zf.read(name)                              # zipfile verifies the CRC-32
        out = cache / f"{a}_{i}.csv"
        out.write_bytes(data)
        manifest[f"{a}_{i}.csv"] = {"source": urls[0].rsplit(".part", 1)[0], "member": name, "bytes": len(data),
                                    "sha256": hashlib.sha256(data).hexdigest(),
                                    "downloaded_at": datetime.now(timezone.utc).isoformat()}
        log(f"  {a}_{i}: {len(data) / 1e6:.1f} MB")
    manifest_p.write_text(json.dumps(manifest, indent=1))
    log(f"fetched {raw.bytes_fetched / 1e6:.1f} MB over HTTP instead of {raw.length / 1e9:.1f} GB")
    return manifest


def load_csv(path: Path) -> pd.DataFrame:
    df = pd.read_csv(path, header=None, names=["ts", "open", "high", "low", "close", "volume", "trades"])
    df.index = pd.to_datetime(df.pop("ts"), unit="s", utc=True)
    return df.sort_index()


def top_up_from_rest(df: pd.DataFrame, md, altname: str, interval: int) -> tuple[pd.DataFrame, dict]:
    """Append newer COMMITTED candles from the REST OHLC endpoint (max 720 most recent).
    The last REST row is the still-open candle and is dropped. Reports any gap honestly."""
    rows = md.ohlc(altname, interval)[:-1]
    rest = pd.DataFrame(rows, columns=["ts", "open", "high", "low", "close", "vwap", "volume", "count"])
    rest.index = pd.to_datetime(rest.pop("ts").astype(int), unit="s", utc=True)
    rest = rest.rename(columns={"count": "trades"})[["open", "high", "low", "close", "volume", "trades"]].astype(float)
    info = {"archive_end": str(df.index[-1]) if len(df) else None, "rest_start": str(rest.index[0]), "rest_end": str(rest.index[-1])}
    step = pd.Timedelta(minutes=interval)
    info["gap"] = bool(len(df) and rest.index[0] > df.index[-1] + step)
    merged = pd.concat([df, rest[~rest.index.isin(df.index)]]).sort_index()
    return merged[~merged.index.duplicated(keep="first")], info
