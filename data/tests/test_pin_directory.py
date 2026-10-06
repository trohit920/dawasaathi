"""Tests for the PIN directory validation rules (invented offices with real-looking points)."""

from __future__ import annotations

from dawasaathi_data.pin_directory import build_pin_directory, placeholder_points
from dawasaathi_data.pin_sources import GeoNamesPlace, Office


def office(
    pin: str,
    name: str,
    lat: float | None,
    lng: float | None,
    office_type: str = "BO",
    district: str = "Mandi",
) -> Office:
    return Office(
        pin=pin,
        name=name,
        officeType=office_type,
        district=district,
        state="Himachal Pradesh",
        lat=lat,
        lng=lng,
        geo="missing" if lat is None else "original",
    )


def place(
    pin: str, name: str, lat: float, lng: float, tehsil: str, accuracy: int = 4
) -> GeoNamesPlace:
    return GeoNamesPlace(
        pin=pin,
        place=name,
        tehsil=tehsil,
        district="Mandi",
        state="Himachal Pradesh",
        lat=lat,
        lng=lng,
        accuracy=accuracy,
    )


MANDI_SPREAD = [
    office(f"1750{10 + i}", f"Village {i}", 31.6 + i * 0.02, 76.9 + i * 0.01) for i in range(6)
]


def _by_pin(
    offices: list[Office], places: list[GeoNamesPlace] | None = None
) -> dict[str, dict[str, object]]:
    records, _ = build_pin_directory(offices, places or [])
    return {r["pin"]: dict(r) for r in records}


def test_main_office_point_is_used_and_names_resolved() -> None:
    offices = [
        *MANDI_SPREAD,
        office("175037", "Cholthra", 31.7149, 76.6898, "PO"),
        office("175037", "Sadhot", 31.711, 76.691),
    ]
    places = [place("175037", "Cholthra", 31.5695, 76.906, "Sarkaghat", accuracy=1)]
    record = _by_pin(offices, places)["175037"]
    assert (record["lat"], record["lng"]) == (31.7149, 76.6898)
    assert (record["areaName"], record["tehsil"], record["district"]) == (
        "Cholthra",
        "Sarkaghat",
        "Mandi",
    )
    assert record["flags"] == []


def test_placeholder_points_shared_by_branches_are_ignored() -> None:
    shared = (31.708256, 76.931376)
    branches = [office("175021", f"B{i}", *shared) for i in range(4)]
    offices = [*MANDI_SPREAD, *branches, office("175021", "Bhangrotu", 31.611, 76.9198, "PO")]
    assert shared in placeholder_points(offices)
    record = _by_pin(offices)["175021"]
    assert (record["lat"], record["lng"]) == (31.611, 76.9198)


def test_district_outlier_is_excluded() -> None:
    offices = [
        *MANDI_SPREAD,
        office("175099", "Far BO", 21.5, 81.5),
        office("175099", "Near BO", 31.65, 76.92),
    ]
    record = _by_pin(offices)["175099"]
    assert (record["lat"], record["lng"]) == (31.65, 76.92)


def test_branch_consensus_overrules_a_lone_main_office() -> None:
    branches = [office("175050", f"B{i}", 31.70 + i * 0.01, 76.73 + i * 0.01) for i in range(3)]
    offices = [*MANDI_SPREAD, *branches, office("175050", "Main", 31.30, 76.90, "PO")]
    record = _by_pin(offices)["175050"]
    assert record["flags"] == ["main_office_overruled_by_branches"]
    assert record["lat"] == 31.71


def test_pin_without_trusted_points_keeps_names_and_no_coordinates() -> None:
    record = _by_pin([*MANDI_SPREAD, office("175077", "Lone", None, None)])["175077"]
    assert record["lat"] is None
    assert record["areaName"] == "Lone"
    assert "no_trusted_coordinates" in record["flags"]  # type: ignore[operator]


def test_geonames_disagreement_is_flagged_not_applied() -> None:
    offices = [*MANDI_SPREAD, office("175037", "Cholthra", 31.7149, 76.6898, "PO")]
    record = _by_pin(offices, [place("175037", "Cholthra", 31.2, 76.2, "Sarkaghat")])["175037"]
    assert record["flags"] == ["geonames_disagrees"]
    assert record["lat"] == 31.7149


def test_report_counts() -> None:
    _, report = build_pin_directory([*MANDI_SPREAD, office("175077", "Lone", None, None)], [])
    assert report["pins"] == 7
    assert report["pins_with_coordinates"] == 6
    assert report["pin_flags"] == {"no_trusted_coordinates": 1}
