"""Manifest validation, seeded stratified split and seal tests (handwritten entries)."""

from __future__ import annotations

import pytest
from dawasaathi_evals.errors import ManifestError, SealError
from dawasaathi_evals.manifest import ManifestEntry, manifest_hash, validate_manifest
from dawasaathi_evals.split import seal, stratified_split, verify_seal


def _entry(i: int, form: str) -> dict[str, object]:
    return {
        "id": f"p{i:02d}",
        "file": f"p{i:02d}.jpg",
        "consent_ref": f"form-{i}",
        "dosage_form": form,
        "truth": {},
    }


ENTRIES = validate_manifest([_entry(i, "tablet" if i < 8 else "syrup") for i in range(12)])


def test_split_is_stratified_and_reproducible() -> None:
    dev, test = stratified_split(ENTRIES)
    assert len(dev) + len(test) == 12
    assert sum(e["dosage_form"] == "syrup" for e in test) == 2
    assert sum(e["dosage_form"] == "tablet" for e in test) == 4
    assert stratified_split(ENTRIES) == (dev, test)
    assert {e["id"] for e in dev}.isdisjoint({e["id"] for e in test})


def test_different_seed_changes_split() -> None:
    assert stratified_split(ENTRIES, seed=1)[1] != stratified_split(ENTRIES, seed=42)[1]


def test_seal_detects_change() -> None:
    _, test = stratified_split(ENTRIES)
    sealed = seal(test)
    verify_seal(test, sealed)
    changed: list[ManifestEntry] = [dict(test[0], file="other.jpg"), *test[1:]]  # type: ignore[list-item]
    with pytest.raises(SealError):
        verify_seal(changed, sealed)


def test_hash_is_order_independent() -> None:
    assert manifest_hash(ENTRIES) == manifest_hash(list(reversed(ENTRIES)))


@pytest.mark.parametrize(
    "raw",
    [
        {},
        [1],
        [{"id": "a"}],
        [_entry(1, "tablet"), _entry(1, "tablet")],
        [dict(_entry(2, "t"), consent_ref=" ")],
    ],
)
def test_manifest_rejects(raw: object) -> None:
    with pytest.raises(ManifestError):
        validate_manifest(raw)
