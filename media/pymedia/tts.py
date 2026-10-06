"""TTS adapter (I/O): Piper per-line synthesis, 48 kHz resampling, timeline layout.

Writes out/build/<program>/voice.wav and src/generated/timing/<program>.json. If the
narration overflows the duration window, it re-synthesises at a faster speaking rate.
PLACEHOLDER NARRATION: open-source TTS, to be replaced by the owner's voice.
"""

from __future__ import annotations

import hashlib
import json
import logging
import subprocess
import wave
from pathlib import Path
from typing import Final

import numpy as np
import numpy.typing as npt
from piper import PiperVoice, SynthesisConfig

from pymedia.config import (
    BUILD_DIR,
    FPS,
    MODELS_DIR,
    NARRATION_DIR,
    SAMPLE_RATE,
    TIMING_DIR,
    VOICES,
    Program,
)
from pymedia.errors import AudioError, TimingError
from pymedia.narration import Line, check_parallel, parse_narration, spoken
from pymedia.syllables import syllables
from pymedia.timing import Layout, layout, nth_line

LOGGER: Final = logging.getLogger(__name__)
Samples = npt.NDArray[np.float32]
LENGTH_SCALES: Final = (1.0, 0.94, 0.88, 0.82)
INT16_MAX: Final = 32767


def _voice(language: str, cache: dict[str, PiperVoice]) -> PiperVoice:
    """Load (once) the Piper voice for a language."""
    if language not in cache:
        model = MODELS_DIR / f"{VOICES[language]}.onnx"
        if not model.exists():
            msg = f"missing voice model {model}"
            raise AudioError(msg)
        cache[language] = PiperVoice.load(model)
    return cache[language]


def _synthesize(line: Line, scale: float, cache: dict[str, PiperVoice], out_dir: Path) -> Path:
    """Synthesize one line to a cached 48 kHz mono WAV and return its path."""
    text = spoken(line.text, line.language)
    key = hashlib.sha256(f"{VOICES[line.language]}|{scale}|{text}".encode()).hexdigest()[:16]
    target = out_dir / f"{key}.wav"
    if target.exists():
        return target
    raw = out_dir / f"{key}.raw.wav"
    voice = _voice(line.language, cache)
    with wave.open(str(raw), "wb") as handle:
        voice.synthesize_wav(text, handle, syn_config=SynthesisConfig(length_scale=scale))
    cmd = [
        "ffmpeg",
        "-loglevel",
        "error",
        "-y",
        "-i",
        str(raw),
        "-ac",
        "1",
        "-ar",
        str(SAMPLE_RATE),
        str(target),
    ]
    subprocess.run(cmd, check=True)  # noqa: S603 (fixed argv, no shell)
    raw.unlink()
    return target


def _read(path: Path) -> Samples:
    """Read a mono 16-bit WAV as float32 samples."""
    with wave.open(str(path), "rb") as handle:
        data = np.frombuffer(handle.readframes(handle.getnframes()), dtype=np.int16)
    return data.astype(np.float32) / INT16_MAX


def _write(path: Path, samples: Samples) -> None:
    """Write float32 samples as a mono 16-bit 48 kHz WAV."""
    clipped = np.clip(samples, -1.0, 1.0)
    with wave.open(str(path), "wb") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(SAMPLE_RATE)
        handle.writeframes((clipped * INT16_MAX).astype(np.int16).tobytes())


def _fit(prog: Program, lines: list[Line], out_dir: Path) -> tuple[Layout, list[Path], float]:
    """Synthesize at decreasing length scales until the layout fits the window."""
    cache: dict[str, PiperVoice] = {}
    for scale in LENGTH_SCALES:
        paths = [_synthesize(line, scale, cache, out_dir) for line in lines]
        durations = [len(_read(p)) / SAMPLE_RATE for p in paths]
        try:
            result = layout(
                list(prog.scenes), [x.scene for x in lines], durations, prog.minimums, prog.window
            )
        except TimingError as error:
            LOGGER.warning("program %s at length scale %s: %s", prog.name, scale, error)
            continue
        return result, paths, scale
    msg = f"{prog.name}: narration does not fit {prog.window} even at the fastest rate"
    raise TimingError(msg)


def _subtitles(prog: Program, lines: list[Line]) -> dict[str, list[str]]:
    """Line-parallel subtitle texts by language."""
    result: dict[str, list[str]] = {}
    for name in prog.subtitles:
        language = name.rsplit("-", 1)[-1]
        other = parse_narration(
            (NARRATION_DIR / f"{name}.txt").read_text(encoding="utf-8"), language
        )
        check_parallel(lines, other)
        result[language] = [x.text for x in other]
    return result


def _frame(seconds: float) -> int:
    """Seconds to the nearest frame."""
    return round(seconds * FPS)


def _timing_json(prog: Program, lines: list[Line], plan: Layout, scale: float) -> dict[str, object]:
    """Timing document consumed by the Remotion compositions."""
    total = _frame(plan.total)
    starts = [_frame(s.start) for s in plan.scenes] + [total]
    scenes = [
        {"id": s.scene, "from": starts[i], "durationInFrames": starts[i + 1] - starts[i]}
        for i, s in enumerate(plan.scenes)
    ]
    subs = _subtitles(prog, lines)
    placed = [
        {
            "scene": p.scene,
            "language": lines[p.index].language,
            "text": lines[p.index].text,
            "subtitles": {k: v[p.index] for k, v in subs.items()},
            "from": _frame(p.start),
            "to": _frame(p.end),
            "startSec": round(p.start, 3),
            "endSec": round(p.end, 3),
        }
        for p in plan.lines
    ]
    cues = [
        {"sound": c.sound, "frame": _frame(nth_line(plan, c.scene, c.line).start + c.offset_s)}
        for c in prog.cues
    ]
    speech_s = sum(p.end - p.start for p in plan.lines)
    spoken_syllables = sum(
        syllables(spoken(lines[p.index].text, lines[p.index].language)) for p in plan.lines
    )
    rate = round(spoken_syllables / speech_s, 2) if speech_s > 0 else 0.0
    return {
        "program": prog.name,
        "syllablesPerSecond": rate,
        "language": prog.language,
        "fps": FPS,
        "totalFrames": total,
        "totalSec": round(total / FPS, 3),
        "lengthScale": scale,
        "voice": VOICES[prog.language],
        "scenes": scenes,
        "lines": placed,
        "cues": cues,
    }


def build_voice(prog: Program) -> dict[str, object]:
    """Synthesize a program's narration, write voice.wav and the timing JSON."""
    lines = parse_narration(
        (NARRATION_DIR / f"{prog.narration}.txt").read_text(encoding="utf-8"), prog.language
    )
    out_dir = BUILD_DIR / prog.name
    (out_dir / "lines").mkdir(parents=True, exist_ok=True)
    plan, paths, scale = _fit(prog, lines, out_dir / "lines")
    timing = _timing_json(prog, lines, plan, scale)
    samples_total = round(plan.total * FPS) * SAMPLE_RATE // FPS
    track = np.zeros(samples_total + SAMPLE_RATE, dtype=np.float32)
    for placed, path in zip(plan.lines, paths, strict=True):
        samples = _read(path)
        start = round(placed.start * SAMPLE_RATE)
        track[start : start + len(samples)] += samples
    _write(out_dir / "voice.wav", track[:samples_total])
    TIMING_DIR.mkdir(parents=True, exist_ok=True)
    (TIMING_DIR / f"{prog.name}.json").write_text(
        json.dumps(timing, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    LOGGER.info(
        "program %s: %.2f s, length scale %s, %d lines", prog.name, plan.total, scale, len(lines)
    )
    return timing
