"""Hindi number words for the placeholder TTS voice (pure; spoken form only).

Piper's Hindi voices misread digit strings ("1152", "2022-23"), so the spoken narration
spells numbers out in Hindi words, Indian grouping (hazaar, lakh, crore). Captions keep
digits. PENDING NATIVE REVIEW.
"""

from __future__ import annotations

import re
from typing import Final

from pymedia.errors import NarrationError

ONES: Final = (
    "शून्य",
    "एक",
    "दो",
    "तीन",
    "चार",
    "पाँच",
    "छह",
    "सात",
    "आठ",
    "नौ",
    "दस",
    "ग्यारह",
    "बारह",
    "तेरह",
    "चौदह",
    "पंद्रह",
    "सोलह",
    "सत्रह",
    "अठारह",
    "उन्नीस",
    "बीस",
    "इक्कीस",
    "बाईस",
    "तेईस",
    "चौबीस",
    "पच्चीस",
    "छब्बीस",
    "सत्ताईस",
    "अट्ठाईस",
    "उनतीस",
    "तीस",
    "इकतीस",
    "बत्तीस",
    "तैंतीस",
    "चौंतीस",
    "पैंतीस",
    "छत्तीस",
    "सैंतीस",
    "अड़तीस",
    "उनतालीस",
    "चालीस",
    "इकतालीस",
    "बयालीस",
    "तैंतालीस",
    "चवालीस",
    "पैंतालीस",
    "छियालीस",
    "सैंतालीस",
    "अड़तालीस",
    "उनचास",
    "पचास",
    "इक्यावन",
    "बावन",
    "तिरपन",
    "चौवन",
    "पचपन",
    "छप्पन",
    "सत्तावन",
    "अट्ठावन",
    "उनसठ",
    "साठ",
    "इकसठ",
    "बासठ",
    "तिरसठ",
    "चौंसठ",
    "पैंसठ",
    "छियासठ",
    "सड़सठ",
    "अड़सठ",
    "उनहत्तर",
    "सत्तर",
    "इकहत्तर",
    "बहत्तर",
    "तिहत्तर",
    "चौहत्तर",
    "पचहत्तर",
    "छिहत्तर",
    "सतहत्तर",
    "अठहत्तर",
    "उनासी",
    "अस्सी",
    "इक्यासी",
    "बयासी",
    "तिरासी",
    "चौरासी",
    "पचासी",
    "छियासी",
    "सत्तासी",
    "अट्ठासी",
    "नवासी",
    "नब्बे",
    "इक्यानवे",
    "बानवे",
    "तिरानवे",
    "चौरानवे",
    "पंचानवे",
    "छियानवे",
    "सत्तानवे",
    "अट्ठानवे",
    "निन्यानवे",
)
HUNDRED: Final = 100
if len(ONES) != HUNDRED:  # pragma: no cover (guards the word table)
    msg = "ONES must hold 0..99"
    raise NarrationError(msg)
SCALES: Final = ((10_000_000, "करोड़"), (100_000, "लाख"), (1_000, "हज़ार"), (HUNDRED, "सौ"))
MAX_SPOKEN: Final = 10**11
DECIMAL_POINT: Final = "दशमलव"
YEAR_RANGE_WORD: Final = "से"
NUMBER: Final = re.compile(r"(?<![\d.])(\d{1,3}(?:,\d{2,3})+|\d+)(?:\.(\d+))?(?![\d])")
YEAR_RANGE: Final = re.compile(r"\b(\d{4})-(\d{2})\b")


def integer_words(n: int) -> str:
    """Hindi words for a non-negative integer below 10^11."""
    if n < 0 or n >= MAX_SPOKEN:
        msg = f"cannot speak {n}"
        raise NarrationError(msg)
    if n < HUNDRED:
        return ONES[n]
    words: list[str] = []
    rest = n
    for value, name in SCALES:
        count, rest = divmod(rest, value)
        if count:
            words.extend([integer_words(count), name])
    if rest:
        words.append(ONES[rest])
    return " ".join(words)


def number_words(integer: str, fraction: str | None) -> str:
    """Words for "1,152" or "43.4" (fraction digits are read one by one)."""
    whole = integer_words(int(integer.replace(",", "")))
    if fraction is None:
        return whole
    return " ".join([whole, DECIMAL_POINT, *(ONES[int(d)] for d in fraction)])


def spell_numbers(text: str) -> str:
    """Replace every number (and "2022-23" year ranges) with Hindi words."""
    ranged = YEAR_RANGE.sub(
        lambda m: (
            f"{integer_words(int(m.group(1)))} {YEAR_RANGE_WORD} {integer_words(int(m.group(2)))}"
        ),
        text,
    )
    return NUMBER.sub(lambda m: number_words(m.group(1), m.group(2)), ranged)
