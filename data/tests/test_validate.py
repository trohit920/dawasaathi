"""Validation tests for products and Kendras."""

from __future__ import annotations

from collections.abc import Callable

import pytest
from dawasaathi_data.errors import SchemaDriftError, ValidationFailedError
from dawasaathi_data.models import Kendra, Product, RawKendra
from dawasaathi_data.pii import drop_pii
from dawasaathi_data.validate import (
    coord_status,
    coord_validity_by_state,
    parse_coordinate,
    summarise_snapshot,
    validate_kendras,
    validate_products,
)

GroupFn = Callable[[list[dict[str, object]]], dict[int, list[RawKendra]]]


def test_products_all_rows_kept(raw_products: list[dict[str, object]]) -> None:
    cleaned, issues = validate_products(raw_products)
    assert len(cleaned) == len(raw_products) == issues["rows_out"]


def test_products_issue_counts(raw_products: list[dict[str, object]]) -> None:
    _, issues = validate_products(raw_products)
    assert issues["mrp_zero"] == 3
    assert issues["surgical_group"] == 2
    assert issues["status_not_active"] == 1
    assert issues["name_changed_by_normalisation"] == 2


def test_products_nbsp_normalised_copy_kept_beside_original(products: list[Product]) -> None:
    row = next(p for p in products if p["drugCode"] == 505)
    assert " " in row["genericName"]
    assert row["genericNameNormalised"] == "Paracetamol Tablets IP 500mg"


def test_products_duplicate_name_is_allowed(products: list[Product]) -> None:
    names = [p["genericNameNormalised"] for p in products if p["drugCode"] in {505, 506}]
    assert names[0] == names[1]


def test_products_serial_no_not_stored(products: list[Product]) -> None:
    assert all("serialNo" not in p for p in products)


def test_products_duplicate_drug_code_raises(raw_products: list[dict[str, object]]) -> None:
    with pytest.raises(ValidationFailedError, match="duplicate drugCode 501"):
        validate_products([*raw_products, raw_products[0]])


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("drugCode", "501"),
        ("productId", None),
        ("mrp", "4.5"),
        ("genericName", 7),
        ("status", True),
    ],
)
def test_products_wrong_types_raise(
    raw_products: list[dict[str, object]], field: str, value: object
) -> None:
    with pytest.raises(SchemaDriftError, match=field):
        validate_products([{**raw_products[0], field: value}])


@pytest.mark.parametrize("mrp", [-1.0, float("nan"), float("inf")])
def test_products_bad_mrp_raises(raw_products: list[dict[str, object]], mrp: float) -> None:
    with pytest.raises(ValidationFailedError):
        validate_products([{**raw_products[0], "mrp": mrp}])


def test_products_int_mrp_becomes_float(raw_products: list[dict[str, object]]) -> None:
    cleaned, _ = validate_products([{**raw_products[0], "mrp": 5}])
    assert isinstance(cleaned[0]["mrp"], float)


def test_products_unknown_field_raises(raw_products: list[dict[str, object]]) -> None:
    with pytest.raises(SchemaDriftError, match="newField"):
        validate_products([{**raw_products[0], "newField": 1}])


def test_products_blank_name_excluded(raw_products: list[dict[str, object]]) -> None:
    cleaned, issues = validate_products([{**raw_products[0], "genericName": "   "}])
    assert cleaned == []
    assert issues["empty_name_excluded"] == 1


@pytest.mark.parametrize(
    ("lat", "lng", "expected"),
    [
        ("28.6315", "77.2167", "valid"),
        (11.0168, 76.9558, "valid"),
        ("0", "0", "invalid"),
        ("77.2167", "28.6315", "invalid"),
        ("51.5", "-0.12", "invalid"),
        ("abc", "80.21", "invalid"),
        ("", "", "missing"),
        (None, "77.2", "missing"),
        ("null", "null", "missing"),
        ("6.0", "68.0", "valid"),
        ("37.6", "97.5", "valid"),
        ("37.61", "97.5", "invalid"),
    ],
)
def test_bbox_flags_out_of_india(lat: object, lng: object, expected: str) -> None:
    assert coord_status(lat, lng)[2] == expected


@pytest.mark.parametrize(
    ("value", "expected"),
    [("28.5", 28.5), (" 77.1 ", 77.1), ("nan", None), ("null", None), (3, 3.0)],
)
def test_parse_coordinate(value: object, expected: float | None) -> None:
    assert parse_coordinate(value) == expected


def test_kendras_issue_counts(raw_kendras: list[dict[str, object]], group: GroupFn) -> None:
    cleaned, issues = validate_kendras(group(raw_kendras))
    assert issues["rows_in"] == 12
    assert issues["duplicate_store_code_dropped"] == 1
    assert len(cleaned) == 11 == issues["rows_out"]
    assert issues["coord_valid"] == 7
    assert issues["coord_invalid"] == 3
    assert issues["coord_missing"] == 1
    assert issues["pin_invalid"] == 1
    assert issues["updated_date_null"] == 2


def test_kendras_invalid_coords_are_nulled(kendras: list[Kendra]) -> None:
    for kendra in kendras:
        if kendra["coordStatus"] != "valid":
            assert kendra["latitude"] is None
            assert kendra["longitude"] is None


def test_kendras_pin_is_string_and_null_dates_none(kendras: list[Kendra]) -> None:
    row = next(k for k in kendras if k["storeCode"] == "PMBJK00902")
    assert row["pinCode"] == "110001"
    assert row["updatedDate"] is None


def test_kendras_address_whitespace_normalised(kendras: list[Kendra]) -> None:
    row = next(k for k in kendras if k["storeCode"] == "PMBJK00905")
    assert row["kendraAddress"] == "Unit 5, Sample Road, East Delhi"


def test_coord_validity_by_state(kendras: list[Kendra]) -> None:
    table = coord_validity_by_state(kendras)
    assert table["Delhi"] == {"total": 6.0, "valid": 3.0, "valid_pct": 50.0}
    assert table["Andaman And Nicobar Islands"]["valid_pct"] == 100.0


def test_summarise_snapshot(products: list[Product], kendras: list[Kendra]) -> None:
    summary = summarise_snapshot(products, kendras)
    assert summary["products"] == 25
    assert summary["products_duplicate_drug_code"] == 0
    assert summary["kendras_duplicate_store_code"] == 0
    assert summary["kendras_coord_valid"] == 7


def _one_state(row: dict[str, object]) -> dict[int, list[RawKendra]]:
    return {7: [drop_pii(row)]}


def test_kendra_null_state_name_uses_state_list(raw_kendras: list[dict[str, object]]) -> None:
    rows = _one_state({**raw_kendras[0], "stateName": None})
    cleaned, issues = validate_kendras(rows, {7: "Delhi (state list)"})
    assert cleaned[0]["stateName"] == "Delhi (state list)"
    assert issues["state_name_from_state_list"] == 1


@pytest.mark.parametrize("store_code", [None, "", "  ", "null"])
def test_kendra_missing_store_code_dropped(
    raw_kendras: list[dict[str, object]], store_code: object
) -> None:
    cleaned, issues = validate_kendras(_one_state({**raw_kendras[0], "storeCode": store_code}))
    assert cleaned == []
    assert issues["missing_store_code_dropped"] == 1


@pytest.mark.parametrize(
    ("field", "counter"),
    [("districtName", "district_name_missing"), ("kendraAddress", "address_missing"),
     ("status", "status_missing")],
)  # fmt: skip
def test_kendra_null_display_fields_counted(
    raw_kendras: list[dict[str, object]], field: str, counter: str
) -> None:
    cleaned, issues = validate_kendras(_one_state({**raw_kendras[0], field: None}))
    assert len(cleaned) == 1
    assert issues[counter] == 1
