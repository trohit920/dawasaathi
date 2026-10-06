"""Data-change gates between two snapshots (pure): price drift (a5) and vanished Kendras (a1).

A product whose MRP changes by more than MRP_DRIFT_RATIO (50%) of the old price, or
whose unit size text changes, is a drift row: it may be a real change or a data-entry
error (for example a 10x slip), and it goes straight to users. A data build is
deployable only when every drift row of the new snapshot is acknowledged in
data/acks/<new snapshot>.json by a named reviewer. Kendras present in the old
snapshot but missing from the new one are listed as vanished (possibly closed).
"""

from __future__ import annotations

import json
from collections.abc import Mapping, Sequence
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Final, cast

from dawasaathi_data.errors import ValidationFailedError
from dawasaathi_data.models import Kendra, Product

MRP_DRIFT_RATIO: Final = 0.5
ACK_DIR_NAME: Final = "acks"


@dataclass(frozen=True)
class DriftRow:
    """One product change that needs a recorded manual acknowledgement."""

    drug_code: int
    name: str
    reasons: tuple[str, ...]
    old_mrp: float
    new_mrp: float
    old_unit_size: str
    new_unit_size: str


@dataclass(frozen=True)
class VanishedKendra:
    """A Kendra in the old snapshot that is missing from the new one."""

    store_code: str
    pin: str
    district: str
    state: str


def _reasons(before: Product, after: Product) -> tuple[str, ...]:
    """Why a product change needs an acknowledgement (empty when it does not)."""
    reasons: list[str] = []
    old, new = before["mrp"], after["mrp"]
    if old > 0 and abs(new - old) / old > MRP_DRIFT_RATIO:
        reasons.append("mrp_change_over_50pct")
    elif old <= 0 < new or new <= 0 < old:
        reasons.append("mrp_appeared_or_vanished")
    if before["unitSize"].strip() != after["unitSize"].strip():
        reasons.append("unit_size_changed")
    return tuple(reasons)


def price_drift(old: Sequence[Product], new: Sequence[Product]) -> list[DriftRow]:
    """Drift rows for products present in both snapshots, sorted by drug code."""
    old_by_code = {p["drugCode"]: p for p in old}
    rows: list[DriftRow] = []
    for after in sorted(new, key=lambda p: p["drugCode"]):
        before = old_by_code.get(after["drugCode"])
        if before is None:
            continue
        reasons = _reasons(before, after)
        if reasons:
            rows.append(
                DriftRow(
                    drug_code=after["drugCode"],
                    name=after["genericName"],
                    reasons=reasons,
                    old_mrp=before["mrp"],
                    new_mrp=after["mrp"],
                    old_unit_size=before["unitSize"],
                    new_unit_size=after["unitSize"],
                )
            )
    return rows


def vanished_kendras(old: Sequence[Kendra], new: Sequence[Kendra]) -> list[VanishedKendra]:
    """Kendras keyed by storeCode that disappeared, sorted by store code."""
    present = {k["storeCode"] for k in new}
    return sorted(
        (
            VanishedKendra(k["storeCode"], k["pinCode"], k["districtName"], k["stateName"])
            for k in old
            if k["storeCode"] not in present
        ),
        key=lambda v: v.store_code,
    )


def unacknowledged(rows: Sequence[DriftRow], ack: Mapping[str, object] | None) -> list[DriftRow]:
    """Drift rows not covered by an acknowledgement file's `drugCodes` list."""
    if ack is None:
        return list(rows)
    reviewer = ack.get("reviewedBy")
    if not isinstance(reviewer, str) or reviewer.strip() == "":
        msg = "acknowledgement file needs a non-empty reviewedBy"
        raise ValidationFailedError(msg)
    codes = ack.get("drugCodes")
    acked = {c for c in codes if isinstance(c, int)} if isinstance(codes, list) else set()
    return [r for r in rows if r.drug_code not in acked]


def ack_path(data_dir: Path, new_snapshot_name: str) -> Path:
    """Where the acknowledgement for a snapshot lives (committed, contains no PII)."""
    return data_dir / ACK_DIR_NAME / f"{new_snapshot_name}.json"


def read_ack(path: Path) -> dict[str, object] | None:
    """Read an acknowledgement file, or None when it does not exist."""
    if not path.is_file():
        return None
    return cast("dict[str, object]", json.loads(path.read_text(encoding="utf-8")))


def drift_report(rows: Sequence[DriftRow], vanished: Sequence[VanishedKendra]) -> dict[str, object]:
    """JSON-ready report of both gates."""
    return {
        "price_drift": [asdict(r) for r in rows],
        "vanished_kendras": [asdict(v) for v in vanished],
        "rules": {"mrp_drift_ratio": MRP_DRIFT_RATIO, "unit_size": "any text change"},
    }
