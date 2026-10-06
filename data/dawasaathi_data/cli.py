"""Command-line entry point: fetch, validate, diff, drift-gate, latest and fetch-pins.

`fetch` pulls the product list and every state's Kendras through the polite client,
validates them and writes one snapshot. The other commands only read local snapshots.
Operational output goes through logging; command results go to stdout.
"""

from __future__ import annotations

import argparse
import json
import logging
import sys
import time
from collections.abc import Sequence
from datetime import UTC, datetime
from pathlib import Path
from typing import Final

from dawasaathi_data.config import PIN_SNAPSHOT_DIR, SNAPSHOT_DIR
from dawasaathi_data.diff import diff_snapshots, render_markdown
from dawasaathi_data.drift import (
    ack_path,
    drift_report,
    price_drift,
    read_ack,
    unacknowledged,
    vanished_kendras,
)
from dawasaathi_data.errors import DataPipelineError
from dawasaathi_data.fetch_kendras import KENDRAS_URL, discover_states, fetch_kendras
from dawasaathi_data.fetch_products import PRODUCTS_URL, fetch_products
from dawasaathi_data.http_client import JanAushadhiClient
from dawasaathi_data.pii import find_pii_keys
from dawasaathi_data.pin_pipeline import run_fetch_pins
from dawasaathi_data.snapshot import (
    SourceInfo,
    latest_snapshot,
    list_snapshots,
    load_snapshot,
    write_snapshot,
)
from dawasaathi_data.validate import (
    coord_validity_by_state,
    summarise_snapshot,
    validate_kendras,
    validate_products,
)

logger = logging.getLogger("dawasaathi_data")

LOG_FORMAT: Final = "%(asctime)s %(levelname)s %(name)s %(message)s"
MIN_SNAPSHOTS_FOR_DIFF: Final = 2
EXIT_OK: Final = 0
EXIT_FAILED: Final = 1


def utc_now_iso() -> str:
    """Return the current UTC time as ISO-8601 with a Z suffix (second precision)."""
    return datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def run_fetch(base_dir: Path) -> Path:
    """Fetch, validate and snapshot products and Kendras; return the snapshot path."""
    client = JanAushadhiClient()
    stage_start = time.monotonic()
    try:
        products_at = utc_now_iso()
        products, product_issues = validate_products(fetch_products(client))
        elapsed = time.monotonic() - stage_start
        logger.info(
            "stage=products rows=%d issues=%s duration_s=%.1f",
            len(products), dict(product_issues), elapsed,
        )  # fmt: skip
        kendras_at = utc_now_iso()
        states, discovery = discover_states(client)
        rows_by_state, state_results = fetch_kendras(client, states)
    finally:
        client.close()
    state_names = {state["stateCode"]: state["name"] for state in states}
    kendras, kendra_issues = validate_kendras(rows_by_state, state_names)
    min_gap = client.pacer.min_gap_seconds()
    logger.info("stage=kendras rows=%d issues=%s requests=%d min_gap_s=%s duration_s=%.1f",
                len(kendras), dict(kendra_issues), len(client.pacer.starts),
                f"{min_gap:.3f}" if min_gap is not None else "n/a",
                time.monotonic() - stage_start)  # fmt: skip
    extra = {
        "state_discovery": discovery,
        "states": state_results,
        "validation": {"products": dict(product_issues), "kendras": dict(kendra_issues)},
        "coord_validity_by_state": coord_validity_by_state(kendras),
        "requests": {"count": len(client.pacer.starts), "min_gap_seconds": min_gap},
    }
    path = write_snapshot(
        base_dir,
        (products, SourceInfo(PRODUCTS_URL, products_at)),
        (kendras, SourceInfo(KENDRAS_URL, kendras_at)),
        extra,
    )
    logger.info("stage=snapshot path=%s", path)
    return path


def run_validate(path: Path) -> int:
    """Re-check a stored snapshot (checksums, PII, keys); return an exit code."""
    snapshot = load_snapshot(path)
    summary = summarise_snapshot(snapshot.products, snapshot.kendras)
    leaked = find_pii_keys([*snapshot.kendras, *snapshot.products])
    logger.info("validate path=%s summary=%s pii_keys=%s", path, dict(summary), sorted(leaked))
    duplicates = summary["products_duplicate_drug_code"] + summary["kendras_duplicate_store_code"]
    return EXIT_FAILED if leaked or duplicates else EXIT_OK


def run_diff(old_path: Path, new_path: Path) -> str:
    """Return the markdown diff between two snapshots."""
    old, new = load_snapshot(old_path), load_snapshot(new_path)
    result = diff_snapshots(old.products, new.products, old.kendras, new.kendras)
    return render_markdown(result, _fetched_at(old.meta), _fetched_at(new.meta))


def run_drift_gate(old_path: Path, new_path: Path, data_dir: Path) -> int:
    """Write drift.json next to the new snapshot; fail when drift rows lack an ack."""
    old, new = load_snapshot(old_path), load_snapshot(new_path)
    rows = price_drift(old.products, new.products)
    vanished = vanished_kendras(old.kendras, new.kendras)
    report = drift_report(rows, vanished)
    (new_path / "drift.json").write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    ack_file = ack_path(data_dir, new_path.name)
    missing = unacknowledged(rows, read_ack(ack_file))
    logger.info(
        "drift-gate drift_rows=%d vanished_kendras=%d unacknowledged=%d ack=%s",
        len(rows),
        len(vanished),
        len(missing),
        ack_file,
    )
    for row in missing:
        sys.stdout.write(f"UNACKED {row.drug_code} {row.name}: {', '.join(row.reasons)}\n")
    return EXIT_FAILED if missing else EXIT_OK


def _fetched_at(meta: dict[str, object]) -> str:
    """Return the products fetch timestamp from snapshot metadata."""
    products = meta.get("products")
    value = products.get("fetched_at_utc") if isinstance(products, dict) else None
    if not isinstance(value, str):
        msg = "snapshot meta has no products.fetched_at_utc"
        raise DataPipelineError(msg)
    return value


def build_parser() -> argparse.ArgumentParser:
    """Build the argument parser."""
    parser = argparse.ArgumentParser(prog="dawasaathi_data", description=__doc__)
    parser.add_argument("--snapshots", type=Path, default=SNAPSHOT_DIR, help="snapshot root")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("fetch", help="fetch products and Kendras into a new snapshot")
    validate = commands.add_parser("validate", help="re-check a snapshot (default: latest)")
    validate.add_argument("path", nargs="?", type=Path)
    diff = commands.add_parser("diff", help="diff two snapshots (default: last two)")
    diff.add_argument("old", nargs="?", type=Path)
    diff.add_argument("new", nargs="?", type=Path)
    diff.add_argument("--out", type=Path, help="also write the markdown report here")
    commands.add_parser("latest", help="print the newest snapshot path")
    gate = commands.add_parser("drift-gate", help="price-drift and vanished-Kendra gate")
    gate.add_argument("old", nargs="?", type=Path)
    gate.add_argument("new", nargs="?", type=Path)
    pins = commands.add_parser("fetch-pins", help="fetch and validate the PIN directory")
    pins.add_argument("--india-post-file", type=Path, help="official CSV downloaded by hand")
    pins.add_argument("--geonames-file", type=Path, help="local copy of GeoNames IN.zip")
    pins.add_argument(
        "--pin-snapshots", type=Path, default=PIN_SNAPSHOT_DIR, help="PIN snapshot root"
    )
    return parser


def _resolve_diff_paths(args: argparse.Namespace, base: Path) -> tuple[Path, Path]:
    """Return explicit diff paths or the two newest snapshots."""
    if args.old is not None and args.new is not None:
        return Path(args.old), Path(args.new)
    snapshots = list_snapshots(base)
    if len(snapshots) < MIN_SNAPSHOTS_FOR_DIFF:
        msg = f"need two snapshots in {base} to diff, found {len(snapshots)}"
        raise DataPipelineError(msg)
    return snapshots[-2], snapshots[-1]


def dispatch(args: argparse.Namespace) -> int:
    """Run the selected command and return an exit code."""
    base = Path(args.snapshots)
    if args.command == "fetch":
        sys.stdout.write(f"{run_fetch(base)}\n")
        return EXIT_OK
    if args.command == "fetch-pins":
        path = run_fetch_pins(Path(args.pin_snapshots), args.india_post_file, args.geonames_file)
        sys.stdout.write(f"{path}\n")
        return EXIT_OK
    if args.command == "drift-gate":
        old, new = _resolve_diff_paths(args, base)
        return run_drift_gate(old, new, base.parent)
    if args.command == "diff":
        old, new = _resolve_diff_paths(args, base)
        report = run_diff(old, new)
        if args.out is not None:
            Path(args.out).write_text(report, encoding="utf-8")
        sys.stdout.write(report)
        return EXIT_OK
    target = args.path if args.command == "validate" and args.path else latest_snapshot(base)
    if target is None:
        msg = f"no snapshot found in {base}"
        raise DataPipelineError(msg)
    if args.command == "validate":
        return run_validate(Path(target))
    sys.stdout.write(f"{target}\n")
    return EXIT_OK


def main(argv: Sequence[str] | None = None) -> int:
    """Parse arguments, run the command and map pipeline errors to exit code 1."""
    logging.basicConfig(level=logging.INFO, format=LOG_FORMAT)
    args = build_parser().parse_args(argv)
    try:
        return dispatch(args)
    except DataPipelineError as error:
        logger.error("%s: %s", type(error).__name__, error)
        return EXIT_FAILED
