"""Acceptance checks for the media outputs (I/O), with a JSON report.

Checks ffprobe size, codecs and duration, ebur128 integrated loudness, SRT parse and
voiced-time coverage, carousel PDF pages and size, graphic sizes, and that fill-facts
fails on an unresolved fact.

Writes out/verify-report.json and returns a process exit code.
"""

from __future__ import annotations

import json
import logging
import re
import subprocess
from pathlib import Path
from typing import Final

from pypdf import PdfReader

from pymedia.config import MAX_HI_SYLLABLES_PER_S, MEDIA_DIR, NARRATION_DIR, OUT_DIR, TIMING_DIR
from pymedia.errors import MediaError
from pymedia.srt import coverage, parse_srt

LOGGER: Final = logging.getLogger(__name__)
WINDOWS: Final = {
    "hero": (60.0, 75.0),
    "teaser-hi": (19.5, 20.5),
    "authority-en": (85.0, 95.0),
    "authority-hi": (85.0, 105.0),
    "tour": (36.0, 45.0),
    "linkedin-hero": (61.0, 77.0),
}
CLIP_WINDOW: Final = (12.0, 15.0)
VIDEOS: Final = (
    ("hero-1080x1350", "hero"),
    ("hero-1920x1080", "hero"),
    ("teaser-hi-1080x1920", "teaser-hi"),
    ("authority-en-1920x1080", "authority-en"),
    ("authority-hi-1920x1080", "authority-hi"),
    ("clip-savings-1080x1350", "clip-savings"),
    ("clip-savings-1920x1080", "clip-savings"),
    ("clip-nosafematch-1080x1350", "clip-nosafematch"),
    ("clip-nosafematch-1920x1080", "clip-nosafematch"),
    ("clip-mcp-1920x1080", "clip-mcp"),
    ("tour-1080x1350", "tour"),
    ("tour-1920x1080", "tour"),
    ("linkedin-hero-1080x1350", "linkedin-hero"),
)
SRTS: Final = (
    ("hero", "en"),
    ("hero", "hi"),
    ("teaser-hi", "hi"),
    ("teaser-hi", "en"),
    ("authority-en", "en"),
    ("authority-hi", "hi"),
    ("tour", "en"),
    ("tour", "hi"),
)
TARGET_LUFS: Final = -16.0
LUFS_TOLERANCE: Final = 1.0
MIN_COVERAGE: Final = 0.95
CAROUSEL_PAGES: Final = 8
PX_PER_PT: Final = 96 / 72
PAGE_PX: Final = (1080, 1350)
PX_TOLERANCE: Final = 1.0
IMAGES: Final = {"og-1200x630.png": (1200, 630), "scorecard-1200x1350.png": (1200, 1350)}
INTEGRATED: Final = re.compile(r"I:\s+(-?\d+(?:\.\d+)?) LUFS")


def _run(argv: list[str]) -> subprocess.CompletedProcess[str]:
    """Run a fixed command and capture text output."""
    return subprocess.run(argv, capture_output=True, text=True, check=False)  # noqa: S603


def _probe(path: Path) -> dict[str, object]:
    """Width, height, codecs and duration of an MP4."""
    out = _run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "stream=codec_type,codec_name,width,height,pix_fmt,color_range:format=duration,size",
            "-of",
            "json",
            str(path),
        ]
    )
    data = json.loads(out.stdout)
    video = next(s for s in data["streams"] if s["codec_type"] == "video")
    audio: dict[str, object] = next((s for s in data["streams"] if s["codec_type"] == "audio"), {})
    return {
        "width": video["width"],
        "height": video["height"],
        "video": video["codec_name"],
        "pix_fmt": video.get("pix_fmt"),
        "color_range": video.get("color_range"),
        "audio": audio.get("codec_name"),
        "seconds": round(float(data["format"]["duration"]), 2),
        "bytes": int(data["format"]["size"]),
    }


def _loudness(path: Path) -> float:
    """Integrated loudness (LUFS) from ffmpeg ebur128 (last summary value)."""
    out = _run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "ebur128", "-f", "null", "-"]
    )
    values = INTEGRATED.findall(out.stderr)
    if not values:
        msg = f"no ebur128 summary for {path.name}"
        raise MediaError(msg)
    return float(values[-1])


def _check_video(name: str, program: str, problems: list[str]) -> dict[str, object]:
    """All checks for one MP4."""
    path = OUT_DIR / f"{name}.mp4"
    if not path.exists():
        problems.append(f"{name}.mp4 missing")
        return {"name": name, "missing": True}
    info = _probe(path)
    width, height = (int(x) for x in name.rsplit("-", 1)[1].split("x"))
    low, high = WINDOWS.get(program, CLIP_WINDOW)
    lufs = _loudness(path)
    checks = {
        "size": (info["width"], info["height"]) == (width, height),
        "codecs": (info["video"], info["audio"]) == ("h264", "aac"),
        "duration": low <= float(str(info["seconds"])) <= high,
        "loudness": abs(lufs - TARGET_LUFS) <= LUFS_TOLERANCE,
        "limited_range": (info["pix_fmt"], info["color_range"]) == ("yuv420p", "tv"),
    }
    problems.extend(
        f"{name}: {k} failed ({info}, {lufs} LUFS)" for k, ok in checks.items() if not ok
    )
    return {"name": name, **info, "lufs": lufs, "window": [low, high], "checks": checks}


def _check_srt(program: str, language: str, problems: list[str]) -> dict[str, object]:
    """Parse an SRT and measure coverage of the program's voiced time."""
    path = OUT_DIR / f"{program}.{language}.srt"
    timing = json.loads((TIMING_DIR / f"{program}.json").read_text(encoding="utf-8"))
    voiced = [(float(x["startSec"]), float(x["endSec"])) for x in timing["lines"]]
    cues = parse_srt(path.read_text(encoding="utf-8"))
    share = coverage(voiced, cues)
    if share < MIN_COVERAGE:
        problems.append(f"{path.name}: coverage {share:.3f}")
    return {"file": path.name, "cues": len(cues), "coverage": round(share, 4)}


def _check_graphics(problems: list[str]) -> dict[str, object]:
    """Carousel pages and sizes; image sizes."""
    reader = PdfReader(OUT_DIR / "carousel.pdf")
    pages = [
        (float(p.mediabox.width) * PX_PER_PT, float(p.mediabox.height) * PX_PER_PT)
        for p in reader.pages
    ]
    if len(pages) != CAROUSEL_PAGES or any(
        abs(w - PAGE_PX[0]) > PX_TOLERANCE or abs(h - PAGE_PX[1]) > PX_TOLERANCE for w, h in pages
    ):
        problems.append(f"carousel.pdf: {len(pages)} pages, sizes {pages[:2]}")
    images: dict[str, object] = {}
    for name, size in IMAGES.items():
        out = _run(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "stream=width,height",
                "-of",
                "csv=p=0",
                str(OUT_DIR / name),
            ]
        )
        got = tuple(int(x) for x in out.stdout.strip().split(","))
        images[name] = got
        if got != size:
            problems.append(f"{name}: {got} != {size}")
    return {
        "carousel_pages": len(pages),
        "carousel_px": [round(x, 1) for x in pages[0]],
        "carousel_bytes": (OUT_DIR / "carousel.pdf").stat().st_size,
        "images": images,
    }


def _check_fill_fails(problems: list[str]) -> bool:
    """fill-facts must exit 1 when a template names an unknown fact."""
    probe = NARRATION_DIR / "zz-unresolved-probe.tmpl.txt"
    probe.write_text("X | {{fact:no_such_fact}}\n", encoding="utf-8")
    try:
        result = _run(["npx", "tsx", str(MEDIA_DIR / "scripts" / "fill-facts.ts")])
    finally:
        probe.unlink()
        (NARRATION_DIR / "zz-unresolved-probe.txt").unlink(missing_ok=True)
    failed = result.returncode == 1 and "no_such_fact" in result.stdout + result.stderr
    if not failed:
        problems.append("fill-facts did not fail on an unresolved fact")
    return failed


def _check_rates(problems: list[str]) -> dict[str, float]:
    """Hindi programs must stay at or below the syllable-rate ceiling."""
    rates: dict[str, float] = {}
    for program in ("teaser-hi", "authority-hi"):
        timing = json.loads((TIMING_DIR / f"{program}.json").read_text(encoding="utf-8"))
        rate = float(timing.get("syllablesPerSecond", 0.0))
        rates[program] = rate
        if rate == 0.0 or rate > MAX_HI_SYLLABLES_PER_S:
            problems.append(f"{program}: {rate} syllables/s (ceiling {MAX_HI_SYLLABLES_PER_S})")
    return rates


def verify_all() -> int:
    """Run every acceptance check; write the report; 0 when all pass."""
    problems: list[str] = []
    report = {
        "videos": [_check_video(n, p, problems) for n, p in VIDEOS],
        "srt": [_check_srt(p, lang, problems) for p, lang in SRTS],
        "graphics": _check_graphics(problems),
        "hindi_syllables_per_s": _check_rates(problems),
        "fill_facts_fails_on_unresolved": _check_fill_fails(problems),
        "problems": problems,
    }
    (OUT_DIR / "verify-report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    for p in problems:
        LOGGER.error("acceptance: %s", p)
    LOGGER.info("acceptance: %d problems", len(problems))
    return 0 if not problems else 1
