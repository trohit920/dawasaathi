"""Tests for the PIN directory source parsers and geo helpers (invented rows)."""

from __future__ import annotations

import pytest
from dawasaathi_data.errors import SchemaDriftError
from dawasaathi_data.geo import haversine_km, in_india_bbox, median_point, quantile
from dawasaathi_data.pin_sources import (
    classify_point,
    office_display_name,
    parse_geonames,
    parse_india_post,
    parse_number,
    tehsil_display_name,
    title_case,
)

HEADER = (
    "circlename,regionname,divisionname,officename,pincode,officetype,delivery,"
    "district,statename,latitude,longitude"
)


def _csv(*rows: str) -> str:
    return "\n".join([HEADER, *rows]) + "\n"


def test_haversine_known_distance_and_zero() -> None:
    delhi, chennai = (28.6139, 77.209), (13.0827, 80.2707)
    assert 1700 < haversine_km(delhi, chennai) < 1800
    assert haversine_km(delhi, delhi) == 0.0


def test_median_and_quantile() -> None:
    assert median_point([(1.0, 10.0), (2.0, 30.0), (100.0, 20.0)]) == (2.0, 20.0)
    assert quantile([5.0, 1.0, 3.0, 2.0], 0.5) == 2.0
    with pytest.raises(ValueError, match="at least one"):
        median_point([])


@pytest.mark.parametrize(
    ("lat", "lng", "expected"),
    [
        (31.7, 76.7, (31.7, 76.7, "original")),
        (76.7, 31.7, (31.7, 76.7, "swapped")),
        (0.0, 0.0, (None, None, "out_of_bbox")),
        (None, 76.7, (None, None, "missing")),
    ],
)
def test_classify_point(lat: float | None, lng: float | None, expected: tuple[object, ...]) -> None:
    assert classify_point(lat, lng) == expected
    assert in_india_bbox(31.7, 76.7)


@pytest.mark.parametrize(
    ("raw", "expected"),
    [("NA", None), ("", None), ("31.5", 31.5), ("28.430354° N", None), (" 76.1 ", 76.1)],
)
def test_parse_number(raw: str, expected: float | None) -> None:
    assert parse_number(raw) == expected


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("Cholthra SO", "Cholthra"),
        ("Achalapur B.O", "Achalapur"),
        ("Baramati H.O", "Baramati"),
        ("Kotla SO Firozabad", "Kotla"),
        ("Vijayapura S.O (Vijayapura(KAR))", "Vijayapura"),
        ("Shimla SO Shimla", "Shimla"),
        ("Sona Bazar B.O.", "Sona Bazar"),
        ("Bosoli", "Bosoli"),
        ("DEVGARH D.S.O", "DEVGARH"),
        ("Baragaon (Jhunjhunu)S.O", "Baragaon (Jhunjhunu)"),
        ("Hosur Road", "Hosur Road"),
        ("Bose Nagar", "Bose Nagar"),
    ],
)
def test_office_display_name(raw: str, expected: str) -> None:
    assert office_display_name(raw) == expected


def test_tehsil_and_title_case() -> None:
    assert tehsil_display_name("Sarkaghat(T)") == "Sarkaghat"
    assert tehsil_display_name("  ") is None
    assert title_case("JAMMU AND KASHMIR") == "Jammu and Kashmir"
    assert title_case("THE DADRA AND NAGAR HAVELI") == "The Dadra and Nagar Haveli"


def test_parse_india_post_rows_and_bad_pins() -> None:
    text = _csv(
        'HP,R,Mandi,"Cholthra SO",175037,PO,Delivery,MANDI,"HIMACHAL PRADESH",31.7149,76.6898',
        'HP Circle,R,Mandi Division,"Sadhot BO",175037,BO,Delivery,MANDI,"HIMACHAL PRADESH",NA,NA',
        "HP Circle,R,D,Bad BO,07503,BO,Delivery,MANDI,HIMACHAL PRADESH,31.7,76.7",
    )
    offices, rejected = parse_india_post(text)
    assert rejected == 1
    assert [o["name"] for o in offices] == ["Cholthra", "Sadhot"]
    assert offices[0]["district"] == "Mandi"
    assert offices[0]["state"] == "Himachal Pradesh"
    assert offices[1]["geo"] == "missing"


def test_parse_india_post_rejects_schema_drift() -> None:
    with pytest.raises(SchemaDriftError, match="lacks columns"):
        parse_india_post("officename,pincode\nX,110001\n")


def test_parse_geonames_skips_malformed() -> None:
    good = (
        "IN\t175037\tCholthra\tHimachal Pradesh\t11\tMandi\t027\tSarkaghat(T)\t\t31.5695\t76.906\t1"
    )
    bad_pin = "IN\t075037\tX\tHP\t11\tMandi\t027\tT\t\t31.5\t76.9\t1"
    short = "IN\t175037\tX"
    places = parse_geonames([good, bad_pin, short])
    assert len(places) == 1
    assert places[0]["tehsil"] == "Sarkaghat"
    assert places[0]["accuracy"] == 1
