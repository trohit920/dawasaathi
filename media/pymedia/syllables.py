"""Devanagari syllable count (pure), for measuring the Hindi narration's speech rate.

A syllable is an independent vowel, or a consonant carrying a vowel: a vowel sign, or the
inherent vowel when no virama follows. The inherent vowel of a word-final consonant is
not spoken in Hindi (schwa deletion), so it is not counted. Latin words count their
vowel groups. An estimate for rate checks, not a linguistic analysis.
"""

from __future__ import annotations

import re
from typing import Final

INDEPENDENT_VOWELS: Final = frozenset(chr(c) for c in range(0x0904, 0x0915))
CONSONANTS: Final = frozenset(chr(c) for c in range(0x0915, 0x093A)) | frozenset(
    chr(c) for c in range(0x0958, 0x0960)
)
VOWEL_SIGNS: Final = frozenset(chr(c) for c in range(0x093E, 0x094D)) | {"ॢ", "ॣ"}
VIRAMA: Final = "्"
NUKTA: Final = "़"
LATIN_VOWELS: Final = re.compile(r"[aeiouy]+", re.IGNORECASE)
WORD: Final = re.compile(r"[ऀ-ॿ]+|[A-Za-z]+")


def _devanagari_word(word: str) -> int:
    """Syllables in one Devanagari word."""
    letters = [ch for ch in word if ch != NUKTA]
    count = 0
    for i, ch in enumerate(letters):
        if ch in INDEPENDENT_VOWELS:
            count += 1
        elif ch in CONSONANTS:
            nxt = letters[i + 1] if i + 1 < len(letters) else None
            if nxt in VOWEL_SIGNS:
                count += 1
            elif nxt is None:
                count += 0 if count > 0 else 1
            elif nxt != VIRAMA:
                count += 1
    return max(count, 1)


def syllables(text: str) -> int:
    """Estimated syllables in a text (Devanagari and Latin words)."""
    total = 0
    for word in WORD.findall(text):
        if word[0].isascii():
            total += max(1, len(LATIN_VOWELS.findall(word)))
        else:
            total += _devanagari_word(word)
    return total
