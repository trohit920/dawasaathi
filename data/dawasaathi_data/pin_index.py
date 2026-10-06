"""PIN code to approximate location index derived from Kendra coordinates (pure).

A PIN's centroid is the mean of valid Kendra coordinates with that PIN. An unknown PIN
falls back to the centroid of its 4-digit, then 3-digit prefix and is flagged
approximate. No external geocoder is used in v1.
"""

from __future__ import annotations

import re
from collections import defaultdict
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Final

from dawasaathi_data.config import PIN_PATTERN, PIN_PREFIX_LENGTHS
from dawasaathi_data.models import Kendra

COORD_DECIMALS: Final = 5
PIN_REGEX: Final = re.compile(PIN_PATTERN)


@dataclass(frozen=True)
class PinLocation:
    """Centroid for a PIN lookup and how it was obtained."""

    lat: float
    lng: float
    approximate: bool
    matched_key: str
    kendra_count: int


@dataclass(frozen=True)
class PinIndex:
    """Centroids keyed by full PIN and by each fallback prefix length."""

    exact: dict[str, tuple[float, float, int]]
    prefixes: dict[int, dict[str, tuple[float, float, int]]]


def _centroids(points: dict[str, list[tuple[float, float]]]) -> dict[str, tuple[float, float, int]]:
    """Average each key's coordinates; returns (lat, lng, count)."""
    result: dict[str, tuple[float, float, int]] = {}
    for key, coords in points.items():
        lat = round(sum(c[0] for c in coords) / len(coords), COORD_DECIMALS)
        lng = round(sum(c[1] for c in coords) / len(coords), COORD_DECIMALS)
        result[key] = (lat, lng, len(coords))
    return result


def build_pin_index(kendras: Sequence[Kendra]) -> PinIndex:
    """Build exact-PIN and prefix centroids from Kendras with valid coordinates and PIN."""
    exact: dict[str, list[tuple[float, float]]] = defaultdict(list)
    prefixes: dict[int, dict[str, list[tuple[float, float]]]] = {
        length: defaultdict(list) for length in PIN_PREFIX_LENGTHS
    }
    for kendra in kendras:
        lat, lng = kendra["latitude"], kendra["longitude"]
        if kendra["coordStatus"] != "valid" or not kendra["pinValid"] or lat is None or lng is None:
            continue
        exact[kendra["pinCode"]].append((lat, lng))
        for length in PIN_PREFIX_LENGTHS:
            prefixes[length][kendra["pinCode"][:length]].append((lat, lng))
    return PinIndex(
        exact=_centroids(exact),
        prefixes={length: _centroids(points) for length, points in prefixes.items()},
    )


def lookup_pin(index: PinIndex, pin: str) -> PinLocation | None:
    """Return the centroid for a PIN, falling back to prefixes (flagged approximate)."""
    if PIN_REGEX.fullmatch(pin) is None:
        return None
    hit = index.exact.get(pin)
    if hit is not None:
        return PinLocation(hit[0], hit[1], approximate=False, matched_key=pin, kendra_count=hit[2])
    for length in PIN_PREFIX_LENGTHS:
        prefix = pin[:length]
        found = index.prefixes.get(length, {}).get(prefix)
        if found is not None:
            return PinLocation(
                found[0], found[1], approximate=True, matched_key=prefix, kendra_count=found[2]
            )
    return None
