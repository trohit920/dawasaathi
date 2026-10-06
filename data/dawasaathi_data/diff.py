"""Diff two snapshots: product and Kendra changes rendered as markdown (pure).

Products are keyed by drugCode (added, removed, renamed, price changed); Kendras are
keyed by storeCode and summarised per state. Timestamps are shown in UTC and IST.
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta, timezone
from typing import Final

from dawasaathi_data.models import Kendra, Product

IST: Final = timezone(timedelta(hours=5, minutes=30), name="IST")
UTC_SUFFIX: Final = "Z"


@dataclass(frozen=True)
class PriceChange:
    """A product whose MRP changed between snapshots (INR)."""

    drug_code: int
    name: str
    old_mrp: float
    new_mrp: float


@dataclass(frozen=True)
class Rename:
    """A product whose generic name changed between snapshots."""

    drug_code: int
    old_name: str
    new_name: str


@dataclass(frozen=True)
class SnapshotDiff:
    """All changes between an older and a newer snapshot."""

    products_added: list[Product] = field(default_factory=list)
    products_removed: list[Product] = field(default_factory=list)
    renamed: list[Rename] = field(default_factory=list)
    price_changed: list[PriceChange] = field(default_factory=list)
    kendras_added_by_state: dict[str, int] = field(default_factory=dict)
    kendras_removed_by_state: dict[str, int] = field(default_factory=dict)

    @property
    def is_empty(self) -> bool:
        """Return True when nothing changed."""
        return not (
            self.products_added
            or self.products_removed
            or self.renamed
            or self.price_changed
            or self.kendras_added_by_state
            or self.kendras_removed_by_state
        )


def diff_products(
    old: Sequence[Product], new: Sequence[Product]
) -> tuple[list[Product], list[Product], list[Rename], list[PriceChange]]:
    """Return added, removed, renamed and price-changed products keyed by drugCode."""
    old_by_code = {p["drugCode"]: p for p in old}
    new_by_code = {p["drugCode"]: p for p in new}
    added = [new_by_code[c] for c in sorted(new_by_code.keys() - old_by_code.keys())]
    removed = [old_by_code[c] for c in sorted(old_by_code.keys() - new_by_code.keys())]
    renamed: list[Rename] = []
    price_changed: list[PriceChange] = []
    for code in sorted(old_by_code.keys() & new_by_code.keys()):
        before, after = old_by_code[code], new_by_code[code]
        if before["genericName"] != after["genericName"]:
            renamed.append(Rename(code, before["genericName"], after["genericName"]))
        if before["mrp"] != after["mrp"]:
            price_changed.append(
                PriceChange(code, after["genericName"], before["mrp"], after["mrp"])
            )
    return added, removed, renamed, price_changed


def diff_kendras(
    old: Sequence[Kendra], new: Sequence[Kendra]
) -> tuple[dict[str, int], dict[str, int]]:
    """Return per-state counts of added and removed Kendras keyed by storeCode."""
    old_by_code = {k["storeCode"]: k for k in old}
    new_by_code = {k["storeCode"]: k for k in new}
    added = Counter(new_by_code[c]["stateName"] for c in new_by_code.keys() - old_by_code.keys())
    removed = Counter(old_by_code[c]["stateName"] for c in old_by_code.keys() - new_by_code.keys())
    return dict(sorted(added.items())), dict(sorted(removed.items()))


def diff_snapshots(
    old_products: Sequence[Product],
    new_products: Sequence[Product],
    old_kendras: Sequence[Kendra],
    new_kendras: Sequence[Kendra],
) -> SnapshotDiff:
    """Compute the full diff between two snapshots."""
    added, removed, renamed, price_changed = diff_products(old_products, new_products)
    k_added, k_removed = diff_kendras(old_kendras, new_kendras)
    return SnapshotDiff(added, removed, renamed, price_changed, k_added, k_removed)


def format_timestamp(utc_iso: str) -> str:
    """Render an ISO-8601 UTC timestamp ending in Z as 'UTC (IST)' text."""
    moment = datetime.fromisoformat(utc_iso.removesuffix(UTC_SUFFIX)).replace(tzinfo=UTC)
    ist = moment.astimezone(IST)
    return f"{moment:%Y-%m-%d %H:%M:%S} UTC ({ist:%Y-%m-%d %H:%M} IST)"


def _product_lines(diff: SnapshotDiff) -> list[str]:
    """Markdown lines for product changes."""
    lines = [
        "## Products",
        f"- Added: {len(diff.products_added)}",
        f"- Removed: {len(diff.products_removed)}",
        f"- Renamed: {len(diff.renamed)}",
        f"- Price changed: {len(diff.price_changed)}",
    ]
    lines += [f"  - added {p['drugCode']}: {p['genericName']}" for p in diff.products_added]
    lines += [f"  - removed {p['drugCode']}: {p['genericName']}" for p in diff.products_removed]
    lines += [f"  - renamed {r.drug_code}: {r.old_name} -> {r.new_name}" for r in diff.renamed]
    lines += [
        f"  - price {c.drug_code}: Rs {c.old_mrp:.2f} -> Rs {c.new_mrp:.2f} ({c.name})"
        for c in diff.price_changed
    ]
    return lines


def render_markdown(diff: SnapshotDiff, old_fetched_utc: str, new_fetched_utc: str) -> str:
    """Render a diff as a markdown report with UTC and IST timestamps."""
    lines = [
        "# Jan Aushadhi snapshot diff",
        "",
        f"- Old snapshot: {format_timestamp(old_fetched_utc)}",
        f"- New snapshot: {format_timestamp(new_fetched_utc)}",
        f"- Result: {'no changes' if diff.is_empty else 'changes found'}",
        "",
        *_product_lines(diff),
        "",
        "## Kendras",
    ]
    states = sorted(diff.kendras_added_by_state.keys() | diff.kendras_removed_by_state.keys())
    if not states:
        lines.append("- No Kendra additions or removals")
    for state in states:
        added = diff.kendras_added_by_state.get(state, 0)
        removed = diff.kendras_removed_by_state.get(state, 0)
        lines.append(f"- {state}: +{added} / -{removed}")
    return "\n".join(lines) + "\n"
