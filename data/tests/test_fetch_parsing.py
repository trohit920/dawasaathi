"""Tests for response parsing in the fetch modules (no network)."""

from __future__ import annotations

import pytest
from dawasaathi_data.errors import SchemaDriftError
from dawasaathi_data.fetch_kendras import kendra_payload, parse_kendra_rows, parse_states
from dawasaathi_data.fetch_products import parse_product_page, product_payload


def test_product_payload_matches_site() -> None:
    assert product_payload(0) == {
        "pageIndex": 0,
        "pageSize": 3000,
        "searchText": "",
        "columnName": "id",
        "orderBy": "asc",
    }


def test_parse_product_page(raw_products: list[dict[str, object]]) -> None:
    body = {
        "responseBody": {
            "newProductResponsesList": raw_products,
            "isLastPage": True,
            "totalElement": len(raw_products),
        }
    }
    page = parse_product_page(body)
    assert len(page.rows) == 25
    assert page.is_last_page is True
    assert page.total_elements == 25


@pytest.mark.parametrize(
    "body",
    [{}, {"responseBody": None}, {"responseBody": {"newProductResponsesList": "x"}}],
)
def test_parse_product_page_drift(body: dict[str, object]) -> None:
    with pytest.raises(SchemaDriftError):
        parse_product_page(body)


def test_parse_states_sorted_by_code() -> None:
    body = {
        "data": [
            {"id": 2, "stateCode": 28, "stateNameInEnglish": "Andhra Pradesh"},
            {"id": 8, "stateCode": 7, "stateNameInEnglish": "Delhi"},
            {"id": 99, "stateCode": None, "stateNameInEnglish": "Broken"},
        ]
    }
    assert parse_states(body) == [
        {"stateCode": 7, "name": "Delhi"},
        {"stateCode": 28, "name": "Andhra Pradesh"},
    ]


@pytest.mark.parametrize("body", [{}, {"data": []}, {"data": "x"}])
def test_parse_states_drift(body: dict[str, object]) -> None:
    with pytest.raises(SchemaDriftError):
        parse_states(body)


def test_kendra_payload_uses_state_code_string() -> None:
    assert kendra_payload(35)["stateId"] == "35"
    assert kendra_payload(35)["pageSize"] == 0


def test_parse_kendra_rows_drops_pii(raw_kendras: list[dict[str, object]]) -> None:
    rows = parse_kendra_rows({"responseBody": {"addKendraResponseList": raw_kendras}})
    assert len(rows) == 12
    assert all("contactPerson" not in r and "contactNumber" not in r for r in rows)


@pytest.mark.parametrize(
    "body", [{"responseBody": None}, {"responseBody": {"addKendraResponseList": None}}]
)
def test_parse_kendra_rows_empty_state(body: dict[str, object]) -> None:
    assert parse_kendra_rows(body) == []
