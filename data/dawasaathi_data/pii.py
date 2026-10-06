"""PII removal for Kendra rows, applied at ingestion before anything is stored.

Operator names and mobile numbers are dropped, plus any key that looks like contact
data. Unknown keys raise SchemaDriftError so new personal fields cannot slip through.
Free-text fields (the address) are scrubbed of phone numbers and email addresses that
operators sometimes type into them.
"""

from __future__ import annotations

import re
from collections.abc import Mapping
from typing import Final, cast

from dawasaathi_data.errors import SchemaDriftError
from dawasaathi_data.models import RawKendra

PII_KEY_PATTERN: Final = re.compile(r"contact|phone|mobile|email", re.IGNORECASE)

DIGIT_RUN_PATTERN: Final = re.compile(r"(?<![\dA-Za-z/])\+?\d(?:[\s.\-]?\d){6,13}(?![\dA-Za-z/])")
"""Digit runs with at most one separator (space, dot, hyphen) between digits.

Runs glued to letters or slashes are property, khasra or CTS numbers, never phones.
"""
EMAIL_PATTERN: Final = re.compile(
    r"[\w.+-]+\s*(?:@|\[\s*at\s*\]|\(\s*at\s*\)|\{\s*at\s*\})\s*[\w-]+"
    r"(?:\s*(?:\.|\[\s*dot\s*\]|\(\s*dot\s*\)|\{\s*dot\s*\})\s*[\w-]+)+",
    re.IGNORECASE,
)
MOBILE_DIGITS: Final = 10
LANDLINE_DIGITS: Final = 11
COUNTRY_MOBILE_DIGITS: Final = 12
MOBILE_FIRST: Final = frozenset("6789")
SCRUBBED_MARKER: Final = "[contact removed]"
FREE_TEXT_FIELDS: Final = ("kendraAddress",)

KEPT_KENDRA_FIELDS: Final = frozenset(
    {
        "id",
        "storeCode",
        "pinCode",
        "stateId",
        "districtId",
        "stateName",
        "districtName",
        "kendraAddress",
        "createdDate",
        "updatedDate",
        "status",
        "latitude",
        "longitude",
    }
)

DROPPED_NON_PII_FIELDS: Final = frozenset({"serialNo", "applicationId"})


def is_pii_key(key: str) -> bool:
    """Return True if a field name looks like personal contact data."""
    return PII_KEY_PATTERN.search(key) is not None


def drop_pii(row: Mapping[str, object]) -> RawKendra:
    """Return a copy of a Kendra row with contact fields removed and unknown keys rejected."""
    unknown = sorted(
        key
        for key in row
        if not is_pii_key(key) and key not in KEPT_KENDRA_FIELDS | DROPPED_NON_PII_FIELDS
    )
    if unknown:
        msg = f"unknown Kendra fields from source: {', '.join(unknown)}"
        raise SchemaDriftError(msg)
    kept = {key: value for key, value in row.items() if key in KEPT_KENDRA_FIELDS}
    for key in FREE_TEXT_FIELDS:
        value = kept.get(key)
        if isinstance(value, str):
            kept[key] = scrub_free_text(value)
    return cast("RawKendra", kept)


def is_phone_digits(digits: str) -> bool:
    """Return True for Indian phone shapes: mobile, 0-prefixed number, or 91 + mobile.

    Shapes: 10 digits starting 6-9; 11 digits starting 0 (STD landline or 0 + mobile);
    12 digits starting 91 followed by 6-9. Errs on the side of scrubbing.
    """
    if len(digits) == MOBILE_DIGITS:
        return digits[0] in MOBILE_FIRST
    if len(digits) == LANDLINE_DIGITS:
        return digits[0] == "0"
    if len(digits) == COUNTRY_MOBILE_DIGITS:
        return digits.startswith("91") and digits[2] in MOBILE_FIRST
    return False


def _scrub_phone(match: re.Match[str]) -> str:
    """Replace a digit run when its digits form a phone number."""
    digits = re.sub(r"\D", "", match.group(0))
    return SCRUBBED_MARKER if is_phone_digits(digits) else match.group(0)


def scrub_free_text(text: str) -> str:
    """Replace phone numbers and email addresses (including obfuscated ones) with a marker."""
    return DIGIT_RUN_PATTERN.sub(_scrub_phone, EMAIL_PATTERN.sub(SCRUBBED_MARKER, text))


def contains_contact_text(text: str) -> bool:
    """Return True if free text still contains a phone number or email address."""
    if EMAIL_PATTERN.search(text) is not None:
        return True
    return any(
        is_phone_digits(re.sub(r"\D", "", m.group(0))) for m in DIGIT_RUN_PATTERN.finditer(text)
    )


def find_pii_keys(rows: list[Mapping[str, object]]) -> set[str]:
    """Return PII-looking keys, plus free-text fields still holding contact text."""
    keys = {key for row in rows for key in row if is_pii_key(key)}
    for row in rows:
        for key in FREE_TEXT_FIELDS:
            value = row.get(key)
            if isinstance(value, str) and contains_contact_text(value):
                keys.add(f"{key}:contact_text")
    return keys
