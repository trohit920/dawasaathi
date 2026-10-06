"""Captions adapter (I/O): faster-whisper word timestamps aligned to the script lines.

For each program: transcribe voice.wav (Whisper small, CPU int8), align every narration
line's cue window to the words heard inside its TTS slot, write SRT files for the voiced
language and every line-parallel subtitle language, and report CER and coverage.
"""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Final

from faster_whisper import WhisperModel

from pymedia.config import MODELS_DIR, OUT_DIR, TIMING_DIR, Program
from pymedia.errors import CaptionError
from pymedia.srt import Cue, cer, coverage, format_srt, parse_srt, split_cues

LOGGER: Final = logging.getLogger(__name__)
WHISPER_SIZE: Final = "small"
SLACK_S: Final = 0.35
MIN_COVERAGE: Final = 0.95
REPORT: Final = OUT_DIR / "captions-report.json"


def _words(
    model: WhisperModel, audio: Path, language: str
) -> tuple[list[tuple[float, float]], str]:
    """Word intervals and the full transcript."""
    segments, _info = model.transcribe(
        str(audio), language=language, word_timestamps=True, beam_size=5
    )
    words: list[tuple[float, float]] = []
    text: list[str] = []
    for segment in segments:
        text.append(segment.text)
        words.extend((w.start, w.end) for w in segment.words or [])
    return words, " ".join(text)


def _window(start: float, end: float, words: list[tuple[float, float]]) -> tuple[float, float]:
    """Cue window: the heard words inside the TTS slot, or the slot itself."""
    inside = [w for w in words if start - SLACK_S <= (w[0] + w[1]) / 2 <= end + SLACK_S]
    if not inside:
        return start, end
    return min(start, inside[0][0]), max(end, inside[-1][1])


def _cues(
    lines: list[dict[str, object]], texts: list[str], words: list[tuple[float, float]]
) -> list[Cue]:
    """Cues for all lines with the given texts."""
    cues: list[Cue] = []
    previous_end = 0.0
    for line, text in zip(lines, texts, strict=True):
        start, end = _window(float(str(line["startSec"])), float(str(line["endSec"])), words)
        cues.extend(split_cues(text, max(start, previous_end), end))
        previous_end = end
    return cues


def build_captions(prog: Program, model: WhisperModel | None = None) -> dict[str, object]:
    """Write SRT files for a program and return its caption report entry."""
    timing = json.loads((TIMING_DIR / f"{prog.name}.json").read_text(encoding="utf-8"))
    lines: list[dict[str, object]] = timing["lines"]
    whisper = model or WhisperModel(
        WHISPER_SIZE, device="cpu", compute_type="int8", download_root=str(MODELS_DIR / "whisper")
    )
    words, transcript = _words(whisper, OUT_DIR / "build" / prog.name / "voice.wav", prog.language)
    voiced = [(float(str(x["startSec"])), float(str(x["endSec"]))) for x in lines]
    entry: dict[str, object] = {
        "program": prog.name,
        "whisper": WHISPER_SIZE,
        "transcript": transcript,
    }
    script = " ".join(str(x["text"]) for x in lines if x["language"] == prog.language)
    entry["cer"] = round(cer(script, transcript), 4)
    languages = {prog.language: [str(x["text"]) for x in lines]}
    for language in {k for x in lines for k in dict(x["subtitles"])}:  # type: ignore[call-overload]
        languages[language] = [str(dict(x["subtitles"])[language]) for x in lines]  # type: ignore[call-overload]
    files: dict[str, float] = {}
    for language, texts in languages.items():
        path = OUT_DIR / f"{prog.name}.{language}.srt"
        path.write_text(format_srt(_cues(lines, texts, words)), encoding="utf-8")
        share = coverage(voiced, parse_srt(path.read_text(encoding="utf-8")))
        if share < MIN_COVERAGE:
            msg = f"{path.name}: covers {share:.1%} of voiced time, below {MIN_COVERAGE:.0%}"
            raise CaptionError(msg)
        files[path.name] = round(share, 4)
    entry["coverage"] = files
    LOGGER.info("captions %s: CER %.3f, coverage %s", prog.name, entry["cer"], files)
    return entry


def write_report(entries: list[dict[str, object]]) -> None:
    """Write the caption report next to the outputs."""
    REPORT.write_text(json.dumps(entries, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
