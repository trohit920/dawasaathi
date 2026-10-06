"""Real-photo manifest schema (pure validation; files live in gitignored evals/real/).

Each entry: id, file, consent_ref (who consented and when, held offline), dosage form
for stratification, and the hand-labelled ground-truth composition.
"""

from __future__ import annotations

import hashlib
import json
from collections.abc import Mapping, Sequence
from typing import TypedDict, cast

from dawasaathi_evals.errors import ManifestError

REQUIRED_FIELDS = ("id", "file", "consent_ref", "dosage_form", "truth")


class ManifestEntry(TypedDict):
    """One labelled real photo."""

    id: str
    file: str
    consent_ref: str
    dosage_form: str
    truth: dict[str, object]


def validate_manifest(raw: object) -> list[ManifestEntry]:
    """Validate a parsed manifest; unique ids, every field present, consent recorded."""
    if not isinstance(raw, list):
        msg = "manifest must be a JSON list"
        raise ManifestError(msg)
    entries: list[ManifestEntry] = []
    seen: set[str] = set()
    for item in raw:
        if not isinstance(item, Mapping):
            msg = "manifest entries must be objects"
            raise ManifestError(msg)
        missing = [f for f in REQUIRED_FIELDS if f not in item]
        if missing:
            msg = f"entry missing fields: {missing}"
            raise ManifestError(msg)
        entry = cast("ManifestEntry", dict(item))
        if entry["id"] in seen or not str(entry["consent_ref"]).strip():
            msg = f"duplicate id or empty consent_ref: {entry['id']}"
            raise ManifestError(msg)
        seen.add(entry["id"])
        entries.append(entry)
    return entries


def manifest_hash(entries: Sequence[ManifestEntry]) -> str:
    """Order-independent SHA-256 of the entries (used to seal the test split)."""
    canonical = sorted(json.dumps(e, sort_keys=True, ensure_ascii=False) for e in entries)
    return hashlib.sha256("\n".join(canonical).encode("utf-8")).hexdigest()
