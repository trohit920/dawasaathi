"""Synthetic case generation tests on a handwritten mini catalogue (no I/O beyond vocab)."""

from __future__ import annotations

from fractions import Fraction

import pytest
from dawasaathi_evals.synthetic_structured import (
    build_cases,
    canonical,
    decimal_text,
    dosage_phrases,
    to_strip,
)


def _comp(
    molecule: str, amount: str, salt: str | None = None, release: str = "IR"
) -> dict[str, object]:
    return {
        "molecule": molecule,
        "saltForm": salt,
        "strength": {"total": {"dim": "mass", "amount": amount}, "perMl": None},
        "release": release,
        "basis": "as_labelled",
    }


PRODUCTS: list[dict[str, object]] = [
    {
        "drugCode": 1,
        "composition": {
            "components": [_comp("paracetamol", "500")],
            "dosageForm": "tablet",
            "filmCoated": False,
            "release": "IR",
        },
    },
    {
        "drugCode": 2,
        "composition": {
            "components": [_comp("telmisartan", "40"), _comp("amlodipine", "5", "besilate")],
            "dosageForm": "tablet",
            "filmCoated": False,
            "release": "IR",
        },
    },
    {
        "drugCode": 3,
        "composition": {
            "components": [_comp("metformin", "1/2", None, "SR")],
            "dosageForm": "capsule",
            "filmCoated": False,
            "release": "IR",
        },
    },
]


@pytest.mark.parametrize(
    ("value", "text"),
    [
        (Fraction(1, 2), "0.5"),
        (Fraction(25, 2), "12.5"),
        (Fraction(500), "500"),
        (Fraction(1, 3), None),
    ],
)
def test_decimal_text(value: Fraction, text: str | None) -> None:
    assert decimal_text(value) == text


def test_canonical_is_order_independent() -> None:
    comp = PRODUCTS[1]["composition"]
    assert isinstance(comp, dict)
    swapped = dict(comp, components=list(reversed(comp["components"])))
    assert canonical(comp) == canonical(swapped)


def test_strip_uses_vocabulary_phrase() -> None:
    strip = to_strip(PRODUCTS[0]["composition"], dosage_phrases())  # type: ignore[arg-type]
    assert strip is not None
    assert strip["dosage_form_as_printed"] == "tablets"


def test_cases_cover_every_kind_and_negatives_differ() -> None:
    cases = build_cases(PRODUCTS, seed=42)
    kinds = {c.kind for c in cases}
    assert {
        "reorder",
        "unit_rescale",
        "suffix_noise",
        "eq_to_rewrite",
        "strength_x2",
        "release",
        "dosage_form",
        "salt_form",
        "drop_component",
        "add_component",
    } <= kinds
    sources = {p["drugCode"]: canonical(p["composition"]) for p in PRODUCTS}  # type: ignore[arg-type]
    for c in cases:
        same = canonical(c.expected) == sources[c.source_code]
        assert same is c.positive


def test_cases_are_deterministic() -> None:
    assert [c.case_id for c in build_cases(PRODUCTS, 42)] == [
        c.case_id for c in build_cases(PRODUCTS, 42)
    ]
    assert [c.strip for c in build_cases(PRODUCTS, 42)] == [
        c.strip for c in build_cases(PRODUCTS, 42)
    ]
