"""PIN centroid index tests."""

from __future__ import annotations

import pytest
from dawasaathi_data.models import Kendra
from dawasaathi_data.pin_index import build_pin_index, lookup_pin


def test_exact_pin_centroid_is_mean(kendras: list[Kendra]) -> None:
    hit = lookup_pin(build_pin_index(kendras), "110001")
    assert hit is not None
    assert hit.approximate is False
    assert hit.kendra_count == 2
    assert hit.lat == pytest.approx((28.6315 + 28.6335) / 2)
    assert hit.lng == pytest.approx((77.2167 + 77.2197) / 2)


@pytest.mark.parametrize(
    ("pin", "matched", "count"),
    [("600099", "6000", 2), ("641099", "6410", 1), ("110555", "110", 2), ("744999", "744", 1)],
)
def test_prefix_fallback_is_approximate(
    kendras: list[Kendra], pin: str, matched: str, count: int
) -> None:
    hit = lookup_pin(build_pin_index(kendras), pin)
    assert hit is not None
    assert hit.approximate is True
    assert hit.matched_key == matched
    assert hit.kendra_count == count


@pytest.mark.parametrize("pin", ["999999", "11009", "abcdef", "", "0110001"])
def test_unknown_or_malformed_pin_returns_none(kendras: list[Kendra], pin: str) -> None:
    assert lookup_pin(build_pin_index(kendras), pin) is None


def test_invalid_coords_and_pins_excluded(kendras: list[Kendra]) -> None:
    index = build_pin_index(kendras)
    assert "110092" not in index.exact
    assert "11009" not in index.exact
    assert "600040" not in index.exact


def test_empty_index() -> None:
    assert lookup_pin(build_pin_index([]), "110001") is None
