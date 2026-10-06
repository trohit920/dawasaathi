"""Shared fixtures: handwritten product and Kendra rows (invented, never copied from source)."""

from __future__ import annotations

import json
from collections.abc import Callable, Mapping
from pathlib import Path
from typing import cast

import pytest
from dawasaathi_data.models import Kendra, Product, RawKendra
from dawasaathi_data.pii import drop_pii
from dawasaathi_data.validate import validate_kendras, validate_products

FIXTURES = Path(__file__).parent / "fixtures"


def _load(name: str) -> list[dict[str, object]]:
    return cast("list[dict[str, object]]", json.loads((FIXTURES / name).read_text("utf-8")))


@pytest.fixture
def raw_products() -> list[dict[str, object]]:
    return _load("products_small.json")


@pytest.fixture
def raw_kendras() -> list[dict[str, object]]:
    return _load("kendras_small.json")


def group_by_state(rows: list[dict[str, object]]) -> dict[int, list[RawKendra]]:
    """Group PII-free rows by their stateId, as the fetcher does."""
    grouped: dict[int, list[RawKendra]] = {}
    for row in rows:
        state = row["stateId"]
        assert isinstance(state, int)
        grouped.setdefault(state, []).append(drop_pii(cast("Mapping[str, object]", row)))
    return grouped


GroupFn = Callable[[list[dict[str, object]]], dict[int, list[RawKendra]]]


@pytest.fixture
def group() -> GroupFn:
    return group_by_state


@pytest.fixture
def products(raw_products: list[dict[str, object]]) -> list[Product]:
    return validate_products(raw_products)[0]


@pytest.fixture
def kendras(raw_kendras: list[dict[str, object]]) -> list[Kendra]:
    return validate_kendras(group_by_state(raw_kendras))[0]
