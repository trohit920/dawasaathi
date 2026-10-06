"""Small geographic helpers shared by the PIN directory checks (pure).

Distances are great-circle (haversine) kilometres on a spherical Earth of radius
6371 km. Medians are taken per coordinate, which is robust to single bad points.
"""

from __future__ import annotations

import math
from collections.abc import Sequence
from statistics import median
from typing import Final

from dawasaathi_data.config import INDIA_LAT_MAX, INDIA_LAT_MIN, INDIA_LNG_MAX, INDIA_LNG_MIN

EARTH_RADIUS_KM: Final = 6371.0
HALF: Final = 0.5
DIAMETER_FACTOR: Final = 2.0

LatLng = tuple[float, float]


def haversine_km(a: LatLng, b: LatLng) -> float:
    """Great-circle distance between two (lat, lng) points in kilometres."""
    lat1, lat2 = math.radians(a[0]), math.radians(b[0])
    d_lat = lat2 - lat1
    d_lng = math.radians(b[1] - a[1])
    h = math.sin(d_lat * HALF) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(d_lng * HALF) ** 2
    return DIAMETER_FACTOR * EARTH_RADIUS_KM * math.asin(min(1.0, math.sqrt(h)))


def in_india_bbox(lat: float, lng: float) -> bool:
    """True when the point lies inside the India bounding box used by the pipeline."""
    return INDIA_LAT_MIN <= lat <= INDIA_LAT_MAX and INDIA_LNG_MIN <= lng <= INDIA_LNG_MAX


def median_point(points: Sequence[LatLng]) -> LatLng:
    """Per-coordinate median of a non-empty point list."""
    if not points:
        msg = "median_point needs at least one point"
        raise ValueError(msg)
    return (median(p[0] for p in points), median(p[1] for p in points))


def quantile(values: Sequence[float], q: float) -> float:
    """Nearest-rank quantile (q in [0, 1]) of a non-empty list."""
    ordered = sorted(values)
    rank = min(len(ordered) - 1, max(0, math.ceil(q * len(ordered)) - 1))
    return ordered[rank]
