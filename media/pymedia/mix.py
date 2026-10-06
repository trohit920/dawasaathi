"""Audio mix adapter (I/O): voice, music bed and sound effects to one loud-normalised WAV.

The bed is set to -28 LUFS and ducked under the voice with a sidechain compressor; the
effects sit at their cue frames; the mix then gets two-pass loudnorm to -16 LUFS
integrated and -1 dBTP. Writes out/build/<program>/mix.wav.
"""

from __future__ import annotations

import json
import logging
import re
import subprocess
from pathlib import Path
from typing import Final

import numpy as np

from pymedia.config import BUILD_DIR, SAMPLE_RATE, TIMING_DIR, Program
from pymedia.errors import AudioError
from pymedia.tts import Samples, _read, _write

LOGGER: Final = logging.getLogger(__name__)
TARGET_I: Final = -16.0
TARGET_TP: Final = -1.0
TARGET_LRA: Final = 11.0
BED_I: Final = -28.0
FADE_S: Final = 1.0
JSON_BLOCK: Final = re.compile(r"\{[^{}]*\"input_i\"[^{}]*\}", re.S)
SFX_GAIN: Final = {"shutter": 0.9, "ticks": 0.7, "chime": 0.6}


def _ffmpeg(args: list[str]) -> str:
    """Run ffmpeg and return stderr; raises AudioError on failure."""
    argv = ["ffmpeg", "-hide_banner", "-nostats", "-y", *args]
    result = subprocess.run(argv, capture_output=True, text=True, check=False)  # noqa: S603
    if result.returncode != 0:
        msg = f"ffmpeg failed: {result.stderr[-400:]}"
        raise AudioError(msg)
    return result.stderr


def _effects(timing: dict[str, object], sfx_dir: Path, length: int) -> Samples:
    """Sound-effect track with every cue placed at its frame."""
    track = np.zeros(length, dtype=np.float32)
    fps = int(str(timing["fps"]))
    for cue in timing["cues"]:  # type: ignore[attr-defined]
        sound = _read(sfx_dir / f"{cue['sound']}.wav") * SFX_GAIN.get(str(cue["sound"]), 1.0)
        start = int(cue["frame"]) * SAMPLE_RATE // fps
        end = min(length, start + len(sound))
        track[start:end] += sound[: end - start]
    return track


def _bed(sfx_dir: Path, length: int) -> Samples:
    """Pad looped to the program length with a fade-out."""
    pad = _read(sfx_dir / "pad.wav")
    bed = np.tile(pad, length // len(pad) + 1)[:length].copy()
    fade = int(FADE_S * SAMPLE_RATE)
    bed[-fade:] *= np.linspace(1.0, 0.0, fade, dtype=np.float32)
    return bed


def _measure(path: Path, chain: str) -> dict[str, str]:
    """First loudnorm pass: measured values as a dict."""
    stderr = _ffmpeg(
        [
            "-i",
            str(path),
            "-af",
            f"{chain}loudnorm=I={TARGET_I}:TP={TARGET_TP}:LRA={TARGET_LRA}:print_format=json",
            "-f",
            "null",
            "-",
        ]
    )
    match = JSON_BLOCK.search(stderr)
    if match is None:
        msg = f"loudnorm measurement missing for {path}"
        raise AudioError(msg)
    values: dict[str, str] = json.loads(match.group(0))
    return values


DUCKING_GRAPH: Final = (
    f"[1:a]aformat=channel_layouts=mono,loudnorm=I={BED_I}:TP=-6:LRA=7,aresample={SAMPLE_RATE},"
    "aformat=channel_layouts=mono[bed];"
    "[0:a]aformat=channel_layouts=mono,asplit=2[v1][v2];"
    "[2:a]aformat=channel_layouts=mono[fx];"
    "[bed][v2]sidechaincompress=threshold=0.03:ratio=6:attack=15:release=350[ducked];"
    "[v1][ducked][fx]amix=inputs=3:normalize=0[out]"
)


def _premix(voice: Path, bed: Path, sfx: Path, out: Path) -> None:
    """Voice plus ducked bed plus effects, mono, unnormalised."""
    inputs = ["-i", str(voice), "-i", str(bed), "-i", str(sfx)]
    _ffmpeg(
        [
            *inputs,
            "-filter_complex",
            DUCKING_GRAPH,
            "-map",
            "[out]",
            "-ar",
            str(SAMPLE_RATE),
            "-ac",
            "1",
            str(out),
        ]
    )


def _normalise(premix: Path, out: Path) -> str:
    """Second loudnorm pass with the first pass's measurements; returns the premix LUFS."""
    m = _measure(premix, "")
    measured = (
        f"measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
        f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}"
    )
    second = f"loudnorm=I={TARGET_I}:TP={TARGET_TP}:LRA={TARGET_LRA}:{measured}:linear=true"
    _ffmpeg(
        [
            "-i",
            str(premix),
            "-af",
            f"{second},aresample={SAMPLE_RATE}",
            "-ar",
            str(SAMPLE_RATE),
            "-ac",
            "2",
            str(out),
        ]
    )
    return m["input_i"]


def mix_music_only(name: str, source: str, extra_s: float) -> Path:
    """Music bed alone, as long as `source`'s voice plus `extra_s`, normalised to the target."""
    work = BUILD_DIR / name
    work.mkdir(parents=True, exist_ok=True)
    length = len(_read(BUILD_DIR / source / "voice.wav")) + int(extra_s * SAMPLE_RATE)
    _write(work / "bed.wav", _bed(BUILD_DIR / "sfx", length))
    out = work / "mix.wav"
    premix_lufs = _normalise(work / "bed.wav", out)
    LOGGER.info("music-only mix %s (bed %s LUFS)", name, premix_lufs)
    return out


def mix_program(prog: Program) -> Path:
    """Mix one program and return the output WAV path."""
    timing = json.loads((TIMING_DIR / f"{prog.name}.json").read_text(encoding="utf-8"))
    work = BUILD_DIR / prog.name
    sfx_dir = BUILD_DIR / "sfx"
    voice_path = work / "voice.wav"
    length = len(_read(voice_path))
    _write(work / "sfx.wav", _effects(timing, sfx_dir, length))
    _write(work / "bed.wav", _bed(sfx_dir, length))
    _premix(voice_path, work / "bed.wav", work / "sfx.wav", work / "premix.wav")
    out = work / "mix.wav"
    premix_lufs = _normalise(work / "premix.wav", out)
    LOGGER.info("mixed %s (premix %s LUFS)", prog.name, premix_lufs)
    return out
