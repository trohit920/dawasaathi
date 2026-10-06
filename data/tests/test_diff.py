"""Snapshot diff tests."""

from __future__ import annotations

from collections.abc import Callable

import pytest
from dawasaathi_data.diff import diff_snapshots, format_timestamp, render_markdown
from dawasaathi_data.models import Kendra, Product

OLD_AT = "2026-10-04T14:00:00Z"
NEW_AT = "2026-10-11T14:00:00Z"
Mutation = Callable[[list[Product]], list[Product]]


def _drop_first(rows: list[Product]) -> list[Product]:
    return rows[1:]


def _add_one(rows: list[Product]) -> list[Product]:
    extra = Product(**{**rows[0], "drugCode": 999, "productId": 99999})
    return [*rows, extra]


def _rename_first(rows: list[Product]) -> list[Product]:
    return [Product(**{**rows[0], "genericName": "Renamed Tablets 5mg"}), *rows[1:]]


def _reprice_first(rows: list[Product]) -> list[Product]:
    return [Product(**{**rows[0], "mrp": rows[0]["mrp"] + 1.0}), *rows[1:]]


def _unchanged(rows: list[Product]) -> list[Product]:
    return list(rows)


@pytest.mark.parametrize(
    ("mutation", "added", "removed", "renamed", "repriced"),
    [
        (_unchanged, 0, 0, 0, 0),
        (_drop_first, 0, 1, 0, 0),
        (_add_one, 1, 0, 0, 0),
        (_rename_first, 0, 0, 1, 0),
        (_reprice_first, 0, 0, 0, 1),
    ],
)
def test_product_diff_cases(
    products: list[Product],
    kendras: list[Kendra],
    mutation: Mutation,
    added: int,
    removed: int,
    renamed: int,
    repriced: int,
) -> None:
    result = diff_snapshots(products, mutation(products), kendras, kendras)
    assert len(result.products_added) == added
    assert len(result.products_removed) == removed
    assert len(result.renamed) == renamed
    assert len(result.price_changed) == repriced
    assert result.is_empty is (added + removed + renamed + repriced == 0)


@pytest.mark.parametrize(
    ("slice_old", "slice_new", "added", "removed"),
    [
        (slice(None), slice(None), {}, {}),
        (slice(None), slice(1, None), {}, {"Delhi": 1}),
        (slice(1, None), slice(None), {"Delhi": 1}, {}),
        (slice(None, -1), slice(1, None), {"Andaman And Nicobar Islands": 1}, {"Delhi": 1}),
    ],
)
def test_kendra_diff_per_state(
    products: list[Product],
    kendras: list[Kendra],
    slice_old: slice,
    slice_new: slice,
    added: dict[str, int],
    removed: dict[str, int],
) -> None:
    result = diff_snapshots(products, products, kendras[slice_old], kendras[slice_new])
    assert result.kendras_added_by_state == added
    assert result.kendras_removed_by_state == removed


def test_empty_report_says_no_changes(products: list[Product], kendras: list[Kendra]) -> None:
    report = render_markdown(diff_snapshots(products, products, kendras, kendras), OLD_AT, NEW_AT)
    assert "Result: no changes" in report
    assert "No Kendra additions or removals" in report


def test_report_lists_price_change(products: list[Product], kendras: list[Kendra]) -> None:
    diff = diff_snapshots(products, _reprice_first(products), kendras, kendras)
    report = render_markdown(diff, OLD_AT, NEW_AT)
    assert "price 501: Rs 4.50 -> Rs 5.50" in report


@pytest.mark.parametrize(
    ("utc", "expected"),
    [
        ("2026-10-04T14:00:00Z", "2026-10-04 14:00:00 UTC (2026-10-04 19:30 IST)"),
        ("2026-10-04T20:15:00Z", "2026-10-04 20:15:00 UTC (2026-10-05 01:45 IST)"),
    ],
)
def test_format_timestamp_utc_and_ist(utc: str, expected: str) -> None:
    assert format_timestamp(utc) == expected
