"""Narration files (pure): parse "SCENE | text" lines and derive the spoken form.

The written form is what captions show; the spoken form is what the TTS voice reads
(acronyms spelled out, "%" as a word, every number spelled out in words, and six-digit
PIN codes read digit by digit). Lines may carry "@hi" to use the Hindi voice.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Final

from pymedia.english_numbers import PIN
from pymedia.english_numbers import spell_numbers as spell_english
from pymedia.errors import NarrationError
from pymedia.hindi_numbers import ONES as HINDI_ONES
from pymedia.hindi_numbers import spell_numbers

COMMENT: Final = "#"
SEPARATOR: Final = "|"
VOICE_MARK: Final = "@"
PLACEHOLDER: Final = re.compile(r"\{\{[^}]*\}\}")
YEAR_RANGE: Final = re.compile(r"\b(\d{4})-(\d{2})\b")
GROUPED: Final = re.compile(r"(?<=\d),(?=\d{3}\b)")

EN_SPOKEN: Final = (
    ("DawaSaathi", "Dawa Saathi"),
    ("PMBI", "P M B I"),
    ("MCP", "M C P"),
    ("AI service", "A I service"),
    ("AI agent", "A I agent"),
    ("AI model", "A I model"),
    ("%", " percent"),
    (" km", " kilometres"),
)
HI_SPOKEN: Final = (
    ("दवासाथी", "दवा साथी"),
    ("ऐप", "ऍप"),
    ("पायलट", "पाइलट"),
    ("PMBI", "पी एम बी आई"),
    ("AI", "ए आई"),
    ("%", " प्रतिशत"),
    (" किमी", " किलोमीटर"),
)


@dataclass(frozen=True)
class Line:
    """One narration line."""

    scene: str
    text: str
    language: str


def parse_narration(content: str, default_language: str) -> list[Line]:
    """Parse a filled narration file; raises NarrationError on bad lines or placeholders."""
    lines: list[Line] = []
    for number, raw in enumerate(content.splitlines(), start=1):
        stripped = raw.strip()
        if stripped == "" or stripped.startswith(COMMENT):
            continue
        if SEPARATOR not in stripped:
            msg = f"line {number}: expected 'SCENE | text'"
            raise NarrationError(msg)
        head, text = (part.strip() for part in stripped.split(SEPARATOR, 1))
        if PLACEHOLDER.search(text):
            msg = f"line {number}: unfilled placeholder in {text!r}"
            raise NarrationError(msg)
        scene, _, voice = head.partition(VOICE_MARK)
        if scene == "" or text == "":
            msg = f"line {number}: empty scene or text"
            raise NarrationError(msg)
        lines.append(Line(scene=scene, text=text, language=voice or default_language))
    if not lines:
        msg = "narration has no lines"
        raise NarrationError(msg)
    return lines


def spoken(text: str, language: str) -> str:
    """Spoken form of a written line for the TTS voice."""
    table: tuple[tuple[str, str], ...]
    if language == "hi":
        pins_read = PIN.sub(lambda m: " ".join(HINDI_ONES[int(d)] for d in m.group(0)), text)
        result = spell_numbers(pins_read)
        table = HI_SPOKEN
    else:
        result = spell_english(YEAR_RANGE.sub(r"\1 to \2", text))
        table = EN_SPOKEN
    for written, said in table:
        result = result.replace(written, said)
    return re.sub(r"\s+", " ", result).strip()


def check_parallel(primary: list[Line], other: list[Line]) -> None:
    """Raise unless two narration files have the same scenes line by line."""
    if [line.scene for line in primary] != [line.scene for line in other]:
        msg = "narration files are not line-parallel (scene sequence differs)"
        raise NarrationError(msg)
