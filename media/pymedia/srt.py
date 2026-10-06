"""SRT captions (pure): cue splitting, SRT format and parse, coverage and CER.

Lines are split into readable cues, serialised and parsed strictly, and checked for
voiced-time coverage and character error rate (CER) of a transcript against the script.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from typing import Final

from pymedia.errors import CaptionError

MAX_CHARS: Final = 42
MAX_ROWS: Final = 2
MS_PER_S: Final = 1000
TIME_RE: Final = re.compile(r"(\d{2}):(\d{2}):(\d{2}),(\d{3})")
CLAUSE_BREAK: Final = re.compile(r"(?<=[.!?।:;,])\s+")


@dataclass(frozen=True)
class Cue:
    """One caption cue (seconds)."""

    start: float
    end: float
    text: str


def wrap(text: str, width: int = MAX_CHARS) -> list[str]:
    """Greedy word wrap to rows of at most `width` characters (long words kept whole)."""
    rows: list[str] = []
    current = ""
    for word in text.split():
        candidate = f"{current} {word}".strip()
        if len(candidate) <= width or current == "":
            current = candidate
        else:
            rows.append(current)
            current = word
    if current:
        rows.append(current)
    return rows


def chunks(text: str) -> list[str]:
    """Split a line into cue texts of at most two wrapped rows, at clause breaks first."""
    pieces: list[str] = []
    current = ""
    for clause in CLAUSE_BREAK.split(text.strip()):
        candidate = f"{current} {clause}".strip()
        if len(wrap(candidate)) <= MAX_ROWS:
            current = candidate
            continue
        if current:
            pieces.append(current)
        rows = wrap(clause)
        while len(rows) > MAX_ROWS:
            pieces.append(" ".join(rows[:MAX_ROWS]))
            rows = rows[MAX_ROWS:]
        current = " ".join(rows)
    if current:
        pieces.append(current)
    return pieces


def split_cues(text: str, start: float, end: float) -> list[Cue]:
    """Cues for one line, sharing its time in proportion to characters."""
    parts = chunks(text)
    total = sum(len(p) for p in parts)
    cues: list[Cue] = []
    cursor = start
    for part in parts:
        length = (end - start) * len(part) / total
        cues.append(Cue(start=cursor, end=cursor + length, text="\n".join(wrap(part))))
        cursor += length
    return cues


def _stamp(seconds: float) -> str:
    """SRT timestamp."""
    ms = round(seconds * MS_PER_S)
    hours, rest = divmod(ms, 3_600_000)
    minutes, rest = divmod(rest, 60_000)
    secs, millis = divmod(rest, MS_PER_S)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{millis:03d}"


def format_srt(cues: list[Cue]) -> str:
    """Serialise cues as SRT."""
    blocks = [
        f"{i}\n{_stamp(c.start)} --> {_stamp(c.end)}\n{c.text}\n"
        for i, c in enumerate(cues, start=1)
    ]
    return "\n".join(blocks)


def _seconds(stamp: str) -> float:
    """Parse an SRT timestamp."""
    match = TIME_RE.fullmatch(stamp.strip())
    if match is None:
        msg = f"bad SRT timestamp {stamp!r}"
        raise CaptionError(msg)
    h, m, s, ms = (int(g) for g in match.groups())
    return h * 3600 + m * 60 + s + ms / MS_PER_S


def parse_srt(content: str) -> list[Cue]:
    """Parse SRT text strictly (index, times, text); raises CaptionError."""
    cues: list[Cue] = []
    for block in re.split(r"\n\s*\n", content.strip()):
        rows = block.splitlines()
        if len(rows) < 3 or not rows[0].strip().isdigit() or " --> " not in rows[1]:  # noqa: PLR2004
            msg = f"bad SRT block: {block[:60]!r}"
            raise CaptionError(msg)
        start, end = (_seconds(x) for x in rows[1].split(" --> "))
        if end <= start:
            msg = f"cue ends before it starts: {rows[1]}"
            raise CaptionError(msg)
        cues.append(Cue(start=start, end=end, text="\n".join(rows[2:])))
    return cues


def _union(intervals: list[tuple[float, float]]) -> list[tuple[float, float]]:
    """Merge overlapping intervals."""
    merged: list[tuple[float, float]] = []
    for start, end in sorted(intervals):
        if merged and start <= merged[-1][1]:
            merged[-1] = (merged[-1][0], max(merged[-1][1], end))
        else:
            merged.append((start, end))
    return merged


def coverage(voiced: list[tuple[float, float]], cues: list[Cue]) -> float:
    """Share of voiced time covered by cues (0..1); 1.0 when nothing is voiced."""
    covered = _union([(c.start, c.end) for c in cues])
    total = sum(e - s for s, e in _union(voiced))
    if total == 0:
        return 1.0
    hit = 0.0
    for vs, ve in _union(voiced):
        for cs, ce in covered:
            hit += max(0.0, min(ve, ce) - max(vs, cs))
    return hit / total


def normalise_for_cer(text: str) -> str:
    """Lower-case letters and digits only (spaces and punctuation removed), NFC."""
    folded = unicodedata.normalize("NFC", text).lower()
    return "".join(ch for ch in folded if unicodedata.category(ch)[0] in {"L", "N", "M"})


def cer(reference: str, hypothesis: str) -> float:
    """Character error rate: Levenshtein distance over reference length."""
    ref, hyp = normalise_for_cer(reference), normalise_for_cer(hypothesis)
    if not ref:
        return 0.0 if not hyp else 1.0
    previous = list(range(len(hyp) + 1))
    for i, rc in enumerate(ref, start=1):
        current = [i]
        for j, hc in enumerate(hyp, start=1):
            current.append(min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (rc != hc)))
        previous = current
    return previous[-1] / len(ref)
