"""Build one validated location record per PIN from India Post offices (pure).

Office points must lie in the India box (swapped pairs are repaired by the parser) and
near their own district's offices. The PIN point is the median of its main offices
(head and sub offices, after which the PIN is named). The branch offices' median is
used instead when there is no main office, or when at least three mutually consistent
branches put the PIN far from its main office (one point loses to a consensus). Copied
placeholder points and branches far from their siblings are excluded. GeoNames
supplies the tehsil and a cross-check by office name; disagreement is flagged in the
report, not used to move the point, because GeoNames often repeats a district default.
"""

from __future__ import annotations

from collections import Counter, defaultdict
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Final, TypedDict

from dawasaathi_data.geo import LatLng, haversine_km, median_point, quantile
from dawasaathi_data.pin_sources import GeoNamesPlace, Office

COORD_DECIMALS: Final = 5
DISTRICT_MIN_OFFICES: Final = 5
DISTRICT_RADIUS_QUANTILE: Final = 0.5
DISTRICT_SPREAD_FACTOR: Final = 3.0
DISTRICT_FLOOR_KM: Final = 50.0
SIBLING_MIN_OFFICES: Final = 3
SIBLING_OUTLIER_KM: Final = 40.0
PLACEHOLDER_MIN_SHARE: Final = 3
MAIN_OFFICE_TYPES: Final = frozenset({"HO", "PO", "SO"})
GEONAMES_MIN_ACCURACY: Final = 4
GEONAMES_DISAGREE_KM: Final = 25.0
STATE_PREFIX_LENGTH: Final = 3
REPORT_SAMPLE_SIZE: Final = 25
OFFICE_RANK: Final = {"HO": 0, "PO": 1, "SO": 1, "BO": 2}
UNRANKED_OFFICE: Final = 9

DistrictKey = tuple[str, str]


class PinRecord(TypedDict):
    """Validated location and names for one PIN; lat/lng are None when untrusted."""

    pin: str
    areaName: str
    tehsil: str | None
    district: str
    state: str
    lat: float | None
    lng: float | None
    offices: int
    locatedOffices: int
    flags: list[str]


class DistrictCentre(TypedDict):
    """Median point and outlier threshold for one (state, district)."""

    lat: float
    lng: float
    thresholdKm: float


def _located(office: Office) -> LatLng | None:
    """The office's point, or None when it has no usable coordinates."""
    lat, lng = office["lat"], office["lng"]
    return None if lat is None or lng is None else (lat, lng)


def district_centres(offices: Sequence[Office]) -> dict[DistrictKey, DistrictCentre]:
    """Median point and adaptive radius per district with enough located offices."""
    points: dict[DistrictKey, list[LatLng]] = defaultdict(list)
    for office in offices:
        point = _located(office)
        if point is not None:
            points[(office["state"], office["district"])].append(point)
    centres: dict[DistrictKey, DistrictCentre] = {}
    for key, pts in points.items():
        if len(pts) < DISTRICT_MIN_OFFICES:
            continue
        centre = median_point(pts)
        radius = quantile([haversine_km(centre, p) for p in pts], DISTRICT_RADIUS_QUANTILE)
        threshold = max(DISTRICT_FLOOR_KM, DISTRICT_SPREAD_FACTOR * radius)
        centres[key] = DistrictCentre(lat=centre[0], lng=centre[1], thresholdKm=threshold)
    return centres


def _district_ok(
    office: Office, point: LatLng, centres: Mapping[DistrictKey, DistrictCentre]
) -> bool:
    """True when the point is within its district's threshold (or the district is too small)."""
    centre = centres.get((office["state"], office["district"]))
    if centre is None:
        return True
    return haversine_km((centre["lat"], centre["lng"]), point) <= centre["thresholdKm"]


@dataclass(frozen=True)
class _Context:
    """Dataset-wide inputs shared by every PIN's checks."""

    centres: Mapping[DistrictKey, DistrictCentre]
    placeholders: frozenset[LatLng]
    geonames_placeholders: frozenset[LatLng]
    tally: Counter[str]


def placeholder_points(offices: Sequence[Office]) -> frozenset[LatLng]:
    """Points shared exactly by several offices: copied defaults, not office positions."""
    counts = Counter(p for p in (_located(o) for o in offices) if p is not None)
    return frozenset(p for p, n in counts.items() if n >= PLACEHOLDER_MIN_SHARE)


def _branch_points(branches: Sequence[LatLng], tally: Counter[str]) -> list[LatLng]:
    """Branch-office points that sit near their siblings; far ones are tallied and dropped."""
    if len(branches) < SIBLING_MIN_OFFICES:
        return list(branches)
    centre = median_point(branches)
    kept = [p for p in branches if haversine_km(centre, p) <= SIBLING_OUTLIER_KM]
    tally["office_sibling_outlier"] += len(branches) - len(kept)
    return kept


def _pin_point(
    offices: Sequence[Office], ctx: _Context, flags: list[str]
) -> tuple[LatLng | None, int]:
    """PIN point from its main offices, else from its branch offices; returns point and count."""
    main: list[LatLng] = []
    branches: list[LatLng] = []
    for office in offices:
        point = _located(office)
        if point is None:
            continue
        if not _district_ok(office, point, ctx.centres):
            ctx.tally["office_district_outlier"] += 1
        elif office["officeType"] in MAIN_OFFICE_TYPES:
            main.append(point)
        elif point in ctx.placeholders:
            ctx.tally["office_placeholder_point"] += 1
        else:
            branches.append(point)
    kept = _branch_points(branches, ctx.tally)
    if main:
        point = median_point(main)
        if (
            len(kept) < SIBLING_MIN_OFFICES
            or haversine_km(point, median_point(kept)) <= SIBLING_OUTLIER_KM
        ):
            return point, len(main)
        flags.append("main_office_overruled_by_branches")
    return (median_point(kept), len(kept)) if kept else (None, 0)


def _majority(values: Sequence[str]) -> str:
    """Most common non-empty value (ties broken alphabetically), or empty."""
    counts = Counter(v for v in values if v)
    if not counts:
        return ""
    return sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))[0][0]


def _area_name(offices: Sequence[Office]) -> str:
    """Name of the PIN's main office: head office, then sub office, then branch."""
    ranked = sorted(
        offices, key=lambda o: (OFFICE_RANK.get(o["officeType"], UNRANKED_OFFICE), o["name"])
    )
    return ranked[0]["name"]


def _tehsil(area: str, places: Sequence[GeoNamesPlace]) -> str | None:
    """GeoNames tehsil for the PIN: the place named like the area office, else the majority."""
    for place in places:
        if place["place"].casefold() == area.casefold() and place["tehsil"]:
            return place["tehsil"]
    majority = _majority([p["tehsil"] or "" for p in places])
    return majority or None


def _geonames_disagrees(
    offices: Sequence[Office], places: Sequence[GeoNamesPlace], ctx: _Context
) -> bool:
    """True when a same-named, well-graded GeoNames place sits far from its India Post office."""
    graded = {
        p["place"].casefold(): (p["lat"], p["lng"])
        for p in places
        if p["accuracy"] >= GEONAMES_MIN_ACCURACY
        and (p["lat"], p["lng"]) not in ctx.geonames_placeholders
    }
    for office in offices:
        point, other = _located(office), graded.get(office["name"].casefold())
        if (
            point is not None
            and other is not None
            and haversine_km(point, other) > GEONAMES_DISAGREE_KM
        ):
            return True
    return False


def _record(
    pin: str, offices: Sequence[Office], places: Sequence[GeoNamesPlace], ctx: _Context
) -> PinRecord:
    """Build one PIN record and its flags."""
    area = _area_name(offices)
    flags: list[str] = []
    point, used = _pin_point(offices, ctx, flags)
    if point is None:
        flags.append("no_trusted_coordinates")
    if _geonames_disagrees(offices, places, ctx):
        flags.append("geonames_disagrees")
    return PinRecord(
        pin=pin,
        areaName=area,
        tehsil=_tehsil(area, places),
        district=_majority([o["district"] for o in offices]),
        state=_majority([o["state"] for o in offices]),
        lat=None if point is None else round(point[0], COORD_DECIMALS),
        lng=None if point is None else round(point[1], COORD_DECIMALS),
        offices=len(offices),
        locatedOffices=used,
        flags=flags,
    )


def _flag_state_mismatch(records: Sequence[PinRecord]) -> int:
    """Flag PINs whose state differs from their 3-digit prefix's majority (report only)."""
    by_prefix: dict[str, list[str]] = defaultdict(list)
    for record in records:
        by_prefix[record["pin"][:STATE_PREFIX_LENGTH]].append(record["state"])
    majority = {prefix: _majority(states) for prefix, states in by_prefix.items()}
    flagged = 0
    for record in records:
        expected = majority[record["pin"][:STATE_PREFIX_LENGTH]]
        if record["state"] and expected and record["state"] != expected:
            record["flags"].append("state_differs_from_prefix")
            flagged += 1
    return flagged


def build_pin_directory(
    offices: Sequence[Office], places: Sequence[GeoNamesPlace]
) -> tuple[list[PinRecord], dict[str, object]]:
    """Build sorted PIN records and a validation report from both sources."""
    tally: Counter[str] = Counter(f"office_geo_{o['geo']}" for o in offices)
    shared_geonames = Counter((p["lat"], p["lng"]) for p in places)
    ctx = _Context(
        centres=district_centres(offices),
        placeholders=placeholder_points(offices),
        geonames_placeholders=frozenset(
            pt for pt, n in shared_geonames.items() if n >= PLACEHOLDER_MIN_SHARE
        ),
        tally=tally,
    )
    by_pin: dict[str, list[Office]] = defaultdict(list)
    for office in offices:
        by_pin[office["pin"]].append(office)
    places_by_pin: dict[str, list[GeoNamesPlace]] = defaultdict(list)
    for place in places:
        places_by_pin[place["pin"]].append(place)
    records = [_record(pin, by_pin[pin], places_by_pin.get(pin, []), ctx) for pin in sorted(by_pin)]
    tally["pin_state_differs_from_prefix"] = _flag_state_mismatch(records)
    return records, _report(records, tally, len(offices))


def _report(
    records: Sequence[PinRecord], tally: Counter[str], office_count: int
) -> dict[str, object]:
    """Counts and samples for the validation report."""
    flag_counts = Counter(flag for r in records for flag in r["flags"])
    samples = {
        flag: [r["pin"] for r in records if flag in r["flags"]][:REPORT_SAMPLE_SIZE]
        for flag in sorted(flag_counts)
    }
    return {
        "offices": office_count,
        "pins": len(records),
        "pins_with_coordinates": sum(1 for r in records if r["lat"] is not None),
        "pins_with_tehsil": sum(1 for r in records if r["tehsil"] is not None),
        "office_checks": dict(sorted(tally.items())),
        "pin_flags": dict(sorted(flag_counts.items())),
        "pin_flag_samples": samples,
        "rules": {
            "district_threshold_km": (
                f"max({DISTRICT_FLOOR_KM}, {DISTRICT_SPREAD_FACTOR} x median radius)"
            ),
            "sibling_outlier_km": SIBLING_OUTLIER_KM,
            "placeholder_min_share": PLACEHOLDER_MIN_SHARE,
            "geonames_disagree_km": GEONAMES_DISAGREE_KM,
            "geonames_min_accuracy": GEONAMES_MIN_ACCURACY,
        },
    }
