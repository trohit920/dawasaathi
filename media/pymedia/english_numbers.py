"""English words for numbers in narration (pure), so the TTS voice never guesses.

"21,123" becomes "twenty-one thousand one hundred and twenty-three", "4.7" becomes "four
point seven", and a six-digit PIN code (1 to 9 then five digits) is read digit by digit
("one seven five zero three seven"). Hindi has its own speller (hindi_numbers).
"""

from __future__ import annotations

import re
from typing import Final

from pymedia.errors import NarrationError

ONES: Final = (
    "zero",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
    "eleven",
    "twelve",
    "thirteen",
    "fourteen",
    "fifteen",
    "sixteen",
    "seventeen",
    "eighteen",
    "nineteen",
)
TENS: Final = ("", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety")
TEEN_LIMIT: Final = 20
TEN: Final = 10
HUNDRED: Final = 100
SCALES: Final = ((1_000_000_000, "billion"), (1_000_000, "million"), (1_000, "thousand"))
MAX_SPOKEN: Final = 10**12
PIN: Final = re.compile(r"(?<![\d,.])[1-9]\d{5}(?![\d,.])")
YEAR: Final = re.compile(r"(?<![\d,.])((?:19|20)\d{2})(?![\d,.%])")
CENTURY: Final = 100
NUMBER: Final = re.compile(r"(?<![\d.])(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?(?!\d)")


def _below_thousand(n: int) -> str:
    """Words for 0..999 (British "and" after the hundreds)."""
    hundreds, rest = divmod(n, HUNDRED)
    parts: list[str] = []
    if hundreds:
        parts.append(f"{ONES[hundreds]} hundred")
    if rest:
        if rest < TEEN_LIMIT:
            words = ONES[rest]
        else:
            tens, ones = divmod(rest, TEN)
            words = TENS[tens] + (f"-{ONES[ones]}" if ones else "")
        parts.append(f"and {words}" if hundreds else words)
    return " ".join(parts) if parts else ONES[0]


def integer_words(n: int) -> str:
    """English words for a non-negative integer below 10^12."""
    if n < 0 or n >= MAX_SPOKEN:
        msg = f"cannot speak {n}"
        raise NarrationError(msg)
    if n < HUNDRED * TEN:
        return _below_thousand(n)
    parts: list[str] = []
    rest = n
    for value, name in SCALES:
        count, rest = divmod(rest, value)
        if count:
            parts.append(f"{_below_thousand(count)} {name}")
    if rest:
        parts.append(("and " if rest < HUNDRED else "") + _below_thousand(rest))
    return " ".join(parts)


def digits_words(digits: str, words: tuple[str, ...] = ONES) -> str:
    """Digit-by-digit reading ("175037" to "one seven five zero three seven")."""
    return " ".join(words[int(d)] for d in digits)


def year_words(year: int) -> str:
    """A year the way it is said: 2022 to "twenty twenty-two", 2005 to "two thousand and five"."""
    high, low = divmod(year, CENTURY)
    if low == 0:
        return f"{integer_words(high)} hundred"
    if low < TEN and high % TEN == 0:
        return integer_words(year)
    return f"{integer_words(high)} {integer_words(low)}"


def spell_numbers(text: str) -> str:
    """Replace PIN codes (digit by digit), years (1900-2099) and other numbers with words."""
    with_pins = PIN.sub(lambda m: digits_words(m.group(0)), text)
    with_years = YEAR.sub(lambda m: year_words(int(m.group(1))), with_pins)

    def number(m: re.Match[str]) -> str:
        whole = integer_words(int(m.group(1).replace(",", "")))
        return whole if m.group(2) is None else f"{whole} point {digits_words(m.group(2))}"

    return NUMBER.sub(number, with_years)
