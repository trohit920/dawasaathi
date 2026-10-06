"""Text normalisation shared by validation and diffing.

NFKC folds compatibility characters; NBSP, tabs and runs of whitespace collapse to a
single ASCII space. The original string is always kept beside the normalised copy.
"""

from __future__ import annotations

import re
import unicodedata
from typing import Final

WHITESPACE_RUN: Final = re.compile(r"\s+")


def normalise_name(value: str) -> str:
    """Return the NFKC form of a name with all whitespace runs collapsed to one space."""
    folded = unicodedata.normalize("NFKC", value).replace(" ", " ")
    return WHITESPACE_RUN.sub(" ", folded).strip()
