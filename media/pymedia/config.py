"""Media programs (pure data): narration, voice, scenes, windows and sound cues.

Each program names its narration file, voice, scene order, visual minimums, duration
window and sound cues. A program is one audio track; several videos can share it
(the hero film in two sizes).
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Final

from pymedia.errors import ConfigLookupError
from pymedia.timing import Window

MEDIA_DIR: Final = Path(__file__).resolve().parent.parent
NARRATION_DIR: Final = MEDIA_DIR / "narration"
MODELS_DIR: Final = MEDIA_DIR / "models"
AUDIO_DIR: Final = MEDIA_DIR / "audio"
BUILD_DIR: Final = MEDIA_DIR / "out" / "build"
OUT_DIR: Final = MEDIA_DIR / "out"
TIMING_DIR: Final = MEDIA_DIR / "src" / "generated" / "timing"
FPS: Final = 30
SAMPLE_RATE: Final = 48000
# Hindi speech rate ceiling (spoken syllables per second of speech) for intelligibility.
MAX_HI_SYLLABLES_PER_S: Final = 5.5
VOICES: Final = {
    "en": "en_GB-alba-medium",
    "hi": os.environ.get("MEDIA_HI_VOICE", "hi_IN-pratham-medium"),
}
SEED: Final = 42


@dataclass(frozen=True)
class Cue:
    """A sound effect anchored to the start of a scene's n-th narration line plus an offset."""

    sound: str
    scene: str
    line: int
    offset_s: float = 0.0


@dataclass(frozen=True)
class Program:
    """One audio program and its timing rules."""

    name: str
    narration: str
    language: str
    subtitles: tuple[str, ...]
    scenes: tuple[str, ...]
    minimums: dict[str, float]
    window: Window
    cues: tuple[Cue, ...] = field(default_factory=tuple)


CLIP_WINDOW: Final = Window(minimum=12.0, ideal=13.5, maximum=15.0)
PROGRAMS: Final = (
    Program(
        name="hero",
        narration="hero-en",
        language="en",
        subtitles=("hero-hi",),
        scenes=("S1", "S2", "S3", "S4", "S5", "S6", "S7"),
        minimums={"S1": 5, "S2": 8, "S3": 9, "S4": 12, "S5": 9, "S6": 10, "S7": 9},
        window=Window(minimum=60.0, ideal=69.0, maximum=75.0),
        cues=(Cue("shutter", "S4", 0, 2.6), Cue("ticks", "S4", 1, 0.0), Cue("chime", "S4", 1, 1.5)),
    ),
    Program(
        name="teaser-hi",
        narration="teaser-hi",
        language="hi",
        subtitles=("teaser-en",),
        scenes=("T1", "T2", "T3", "T4"),
        minimums={"T1": 4.5, "T2": 5, "T3": 5, "T4": 3.5},
        window=Window(minimum=19.5, ideal=20.0, maximum=20.5),
        cues=(Cue("shutter", "T1", 0, 0.2), Cue("chime", "T2", 0, 2.0)),
    ),
    Program(
        name="authority-en",
        narration="authority-en",
        language="en",
        subtitles=(),
        scenes=("A", "B", "C", "D", "E", "F", "G", "H"),
        minimums={"A": 5, "B": 9, "C": 8, "D": 12, "E": 12, "F": 8, "G": 9, "H": 8},
        window=Window(minimum=85.0, ideal=90.0, maximum=95.0),
    ),
    Program(
        name="authority-hi",
        narration="authority-hi",
        language="hi",
        subtitles=(),
        scenes=("A", "B", "C", "D", "E", "F", "G", "H"),
        minimums={"A": 5, "B": 9, "C": 8, "D": 12, "E": 12, "F": 8, "G": 9, "H": 8},
        window=Window(minimum=85.0, ideal=95.0, maximum=105.0),
    ),
    Program(
        name="tour",
        narration="tour-en",
        language="en",
        subtitles=("tour-hi",),
        scenes=("K1", "K2", "K3", "K4", "K5"),
        minimums={"K1": 5, "K2": 5, "K3": 9, "K4": 9, "K5": 5},
        window=Window(minimum=36.0, ideal=40.0, maximum=45.0),
    ),
    Program(
        name="clip-savings",
        narration="clip-savings",
        language="en",
        subtitles=(),
        scenes=("C1", "C2", "C3"),
        minimums={"C1": 3.5, "C2": 4.5, "C3": 3.5},
        window=CLIP_WINDOW,
        cues=(Cue("shutter", "C1", 0, 0.3), Cue("ticks", "C2", 0, 0.0), Cue("chime", "C2", 0, 1.5)),
    ),
    Program(
        name="clip-nosafematch",
        narration="clip-nosafematch",
        language="en",
        subtitles=(),
        scenes=("C1", "C2", "C3"),
        minimums={"C1": 3, "C2": 4.5, "C3": 3.5},
        window=CLIP_WINDOW,
    ),
    Program(
        name="clip-mcp",
        narration="clip-mcp",
        language="en",
        subtitles=(),
        scenes=("C1", "C2", "C3"),
        minimums={"C1": 3.5, "C2": 4.5, "C3": 3.5},
        window=CLIP_WINDOW,
    ),
)


def program(name: str) -> Program:
    """Look up a program by name."""
    for p in PROGRAMS:
        if p.name == name:
            return p
    msg = f"unknown program {name}"
    raise ConfigLookupError(msg)
