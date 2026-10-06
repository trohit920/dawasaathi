"""Parsers for the two PIN directory sources (pure): India Post and GeoNames.

India Post's "All India Pincode Directory till last month" (data.gov.in, GODL-India) is
the primary source: one row per post office with district, state and coordinates.
GeoNames IN postal codes (CC BY 4.0) supply the tehsil (admin3) and an independent
coordinate cross-check. Coordinates are only parsed and box-checked here; outlier
rules live in pin_directory.
"""

from __future__ import annotations

import csv
import io
import re
from collections.abc import Iterable
from typing import Final, Literal, TypedDict

from dawasaathi_data.config import PIN_PATTERN
from dawasaathi_data.errors import SchemaDriftError
from dawasaathi_data.geo import in_india_bbox
from dawasaathi_data.text import normalise_name

GeoQuality = Literal["original", "swapped", "missing", "out_of_bbox"]

INDIA_POST_COLUMNS: Final = (
    "officename",
    "pincode",
    "officetype",
    "delivery",
    "district",
    "statename",
    "latitude",
    "longitude",
)
GEONAMES_COLUMN_COUNT: Final = 12
GEONAMES_PIN, GEONAMES_PLACE, GEONAMES_STATE = 1, 2, 3
GEONAMES_DISTRICT, GEONAMES_TEHSIL = 5, 7
GEONAMES_LAT, GEONAMES_LNG, GEONAMES_ACCURACY = 9, 10, 11
MISSING_TOKENS: Final = frozenset({"", "NA", "N/A", "NULL", "-"})
PIN_REGEX: Final = re.compile(PIN_PATTERN)
OFFICE_SUFFIX: Final = re.compile(
    r"(?:\s+|(?<=\)))(?:D\.?S\.?O|B\.?O|S\.?O|H\.?O|G\.?P\.?O)\.?(?=\s|\(|$).*$", re.IGNORECASE
)
TEHSIL_SUFFIX: Final = re.compile(r"\s*\((?:T|S|M|P|Tq|Tehsil)\)\s*$", re.IGNORECASE)
LOWER_WORDS: Final = frozenset({"and", "of", "the"})


class Office(TypedDict):
    """One India Post office with parsed, box-checked coordinates."""

    pin: str
    name: str
    officeType: str
    district: str
    state: str
    lat: float | None
    lng: float | None
    geo: GeoQuality


class GeoNamesPlace(TypedDict):
    """One GeoNames postal-code row for India."""

    pin: str
    place: str
    tehsil: str | None
    district: str
    state: str
    lat: float
    lng: float
    accuracy: int


def title_case(value: str) -> str:
    """Title-case an upper-case source name ("HIMACHAL PRADESH" to "Himachal Pradesh")."""
    words = normalise_name(value).lower().split(" ")
    return " ".join(
        w if (i > 0 and w in LOWER_WORDS) else w[:1].upper() + w[1:] for i, w in enumerate(words)
    )


def office_display_name(raw: str) -> str:
    """Office name without its office-type suffix and what follows it.

    "Cholthra SO" gives "Cholthra"; "Kotla SO Firozabad" and "Vijayapura S.O (Vijayapura(KAR))"
    give "Kotla" and "Vijayapura" (the trailing text repeats the district).
    """
    return OFFICE_SUFFIX.sub("", normalise_name(raw)).strip()


def tehsil_display_name(raw: str) -> str | None:
    """Tehsil name without markers such as "(T)"; None when blank."""
    cleaned = TEHSIL_SUFFIX.sub("", normalise_name(raw)).strip()
    return cleaned or None


def parse_number(raw: str) -> float | None:
    """Parse a plain decimal coordinate; None for missing or malformed text."""
    text = raw.strip()
    if text.upper() in MISSING_TOKENS:
        return None
    try:
        return float(text)
    except ValueError:
        return None


def classify_point(
    lat: float | None, lng: float | None
) -> tuple[float | None, float | None, GeoQuality]:
    """Keep in-box points, repair swapped (lng, lat) pairs and reject the rest."""
    if lat is None or lng is None:
        return None, None, "missing"
    if in_india_bbox(lat, lng):
        return lat, lng, "original"
    if in_india_bbox(lng, lat):
        return lng, lat, "swapped"
    return None, None, "out_of_bbox"


def _office(row: dict[str, str]) -> Office | None:
    """Build one office from a CSV row, or None when the PIN is malformed."""
    pin = row["pincode"].strip()
    if PIN_REGEX.fullmatch(pin) is None:
        return None
    lat, lng, geo = classify_point(parse_number(row["latitude"]), parse_number(row["longitude"]))
    state = row["statename"].strip()
    return Office(
        pin=pin,
        name=office_display_name(row["officename"]),
        officeType=row["officetype"].strip().upper(),
        district=title_case(row["district"]),
        state="" if state.upper() in MISSING_TOKENS else title_case(state),
        lat=lat,
        lng=lng,
        geo=geo,
    )


def parse_india_post(text: str) -> tuple[list[Office], int]:
    """Parse the India Post CSV; returns offices and the count of rows with bad PINs."""
    reader = csv.DictReader(io.StringIO(text))
    missing = [c for c in INDIA_POST_COLUMNS if c not in (reader.fieldnames or [])]
    if missing:
        msg = f"India Post CSV lacks columns {missing}"
        raise SchemaDriftError(msg)
    offices: list[Office] = []
    rejected = 0
    for row in reader:
        office = _office(row)
        if office is None:
            rejected += 1
        else:
            offices.append(office)
    return offices, rejected


def _place(fields: list[str]) -> GeoNamesPlace | None:
    """Build one GeoNames place, or None when the row is unusable."""
    lat, lng = parse_number(fields[GEONAMES_LAT]), parse_number(fields[GEONAMES_LNG])
    pin = fields[GEONAMES_PIN].strip()
    accuracy = fields[GEONAMES_ACCURACY].strip()
    if (
        lat is None
        or lng is None
        or PIN_REGEX.fullmatch(pin) is None
        or not in_india_bbox(lat, lng)
    ):
        return None
    return GeoNamesPlace(
        pin=pin,
        place=normalise_name(fields[GEONAMES_PLACE]),
        tehsil=tehsil_display_name(fields[GEONAMES_TEHSIL]),
        district=normalise_name(fields[GEONAMES_DISTRICT]),
        state=normalise_name(fields[GEONAMES_STATE]),
        lat=lat,
        lng=lng,
        accuracy=int(accuracy) if accuracy.isdigit() else 0,
    )


def parse_geonames(lines: Iterable[str]) -> list[GeoNamesPlace]:
    """Parse GeoNames IN.txt (tab-separated); malformed rows are skipped."""
    places: list[GeoNamesPlace] = []
    for line in lines:
        fields = line.rstrip("\n").split("\t")
        if len(fields) != GEONAMES_COLUMN_COUNT:
            continue
        place = _place(fields)
        if place is not None:
            places.append(place)
    return places
