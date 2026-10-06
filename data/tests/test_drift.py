"""Tests for the price-drift gate (a5) and vanished Kendras (a1) on invented rows."""

from __future__ import annotations

from typing import cast

import pytest
from dawasaathi_data.drift import (
    price_drift,
    unacknowledged,
    vanished_kendras,
)
from dawasaathi_data.errors import ValidationFailedError
from dawasaathi_data.models import Kendra, Product


def product(code: int, mrp: float, unit: str = "10's") -> Product:
    return Product(
        productId=code,
        drugCode=code,
        genericName=f"Medicine {code}",
        genericNameNormalised=f"medicine {code}",
        groupName="G",
        unitSize=unit,
        mrp=mrp,
        status=1,
    )


def kendra(code: str, pin: str = "175024") -> Kendra:
    return cast(
        "Kendra",
        {"storeCode": code, "pinCode": pin, "districtName": "Mandi", "stateName": "HP"},
    )


@pytest.mark.parametrize(
    ("old", "new", "reasons"),
    [
        (product(1, 10.0), product(1, 15.0), ()),
        (product(1, 10.0), product(1, 15.01), ("mrp_change_over_50pct",)),
        (product(1, 10.0), product(1, 1.0), ("mrp_change_over_50pct",)),
        (product(1, 10.0), product(1, 100.0), ("mrp_change_over_50pct",)),
        (product(1, 0.0), product(1, 12.0), ("mrp_appeared_or_vanished",)),
        (product(1, 10.0), product(1, 10.0, "15's"), ("unit_size_changed",)),
        (
            product(1, 10.0),
            product(1, 30.0, "1 x 15's"),
            ("mrp_change_over_50pct", "unit_size_changed"),
        ),
    ],
)
def test_price_drift_rules(old: Product, new: Product, reasons: tuple[str, ...]) -> None:
    rows = price_drift([old], [new])
    assert tuple(r.reasons for r in rows) == ((reasons,) if reasons else ())


def test_new_and_removed_products_are_not_drift() -> None:
    assert price_drift([product(1, 10.0)], [product(2, 10.0)]) == []


def test_acknowledgement_covers_listed_codes_and_needs_a_reviewer() -> None:
    rows = price_drift([product(1, 10.0), product(2, 10.0)], [product(1, 100.0), product(2, 1.0)])
    assert [r.drug_code for r in unacknowledged(rows, None)] == [1, 2]
    ack = {"reviewedBy": "pharmacist A", "drugCodes": [1]}
    assert [r.drug_code for r in unacknowledged(rows, ack)] == [2]
    with pytest.raises(ValidationFailedError, match="reviewedBy"):
        unacknowledged(rows, {"drugCodes": [1, 2]})


def test_vanished_kendras_listed() -> None:
    gone = vanished_kendras([kendra("PMBJK1"), kendra("PMBJK2")], [kendra("PMBJK2")])
    assert [(v.store_code, v.pin) for v in gone] == [("PMBJK1", "175024")]
