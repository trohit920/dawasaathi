"""Seeded, stratified dev/test split of the real-photo manifest (pure).

Entries are grouped by dosage form and shuffled with a fixed seed, so the split is
reproducible; the test half is sealed by its manifest hash before anyone looks at it.
"""

from __future__ import annotations

import random
from collections import defaultdict
from collections.abc import Sequence

from dawasaathi_evals.config import SEED, TEST_FRACTION
from dawasaathi_evals.errors import SealError
from dawasaathi_evals.manifest import ManifestEntry, manifest_hash


def stratified_split(
    entries: Sequence[ManifestEntry], seed: int = SEED, test_fraction: float = TEST_FRACTION
) -> tuple[list[ManifestEntry], list[ManifestEntry]]:
    """Split into (dev, test) per dosage form; each stratum keeps its test share."""
    groups: dict[str, list[ManifestEntry]] = defaultdict(list)
    for entry in sorted(entries, key=lambda e: e["id"]):
        groups[entry["dosage_form"]].append(entry)
    rng = random.Random(seed)  # noqa: S311 (reproducible split, not cryptography)
    dev: list[ManifestEntry] = []
    test: list[ManifestEntry] = []
    for form in sorted(groups):
        members = groups[form][:]
        rng.shuffle(members)
        cut = round(len(members) * test_fraction)
        test.extend(members[:cut])
        dev.extend(members[cut:])
    return dev, test


def seal(test: Sequence[ManifestEntry]) -> dict[str, object]:
    """Seal record for the test split."""
    return {"test_manifest_sha256": manifest_hash(test), "n": len(test), "seed": SEED}


def verify_seal(test: Sequence[ManifestEntry], sealed: dict[str, object]) -> None:
    """Raise SealError when the test split no longer matches its seal."""
    if sealed.get("test_manifest_sha256") != manifest_hash(test):
        msg = "test split changed since it was sealed"
        raise SealError(msg)
