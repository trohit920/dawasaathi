"""Snapshot adapter tests (use pytest's tmp_path; no network)."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from dawasaathi_data.errors import SnapshotError
from dawasaathi_data.models import Kendra, Product
from dawasaathi_data.snapshot import (
    SourceInfo,
    latest_snapshot,
    list_snapshots,
    load_snapshot,
    snapshot_name,
    write_snapshot,
)

AT_1 = "2026-10-04T14:00:00Z"
AT_2 = "2026-10-04T15:30:05Z"


def _write(base: Path, products: list[Product], kendras: list[Kendra], at: str) -> Path:
    return write_snapshot(
        base,
        (products, SourceInfo("https://example.invalid/products", at)),
        (kendras, SourceInfo("https://example.invalid/kendras", at)),
        {"note": "test"},
    )


def test_round_trip(tmp_path: Path, products: list[Product], kendras: list[Kendra]) -> None:
    loaded = load_snapshot(_write(tmp_path, products, kendras, AT_1))
    assert loaded.products == products
    assert loaded.kendras == kendras
    assert loaded.meta["note"] == "test"


def test_meta_records_source_and_z_timestamp(
    tmp_path: Path, products: list[Product], kendras: list[Kendra]
) -> None:
    path = _write(tmp_path, products, kendras, AT_1)
    meta = json.loads((path / "meta.json").read_text("utf-8"))
    for key, count in (("products", len(products)), ("kendras", len(kendras))):
        assert meta[key]["source_url"].startswith("https://")
        assert meta[key]["fetched_at_utc"].endswith("Z")
        assert meta[key]["row_count"] == count
        assert len(meta[key]["sha256"]) == 64


def test_snapshot_refuses_pii(
    tmp_path: Path, products: list[Product], kendras: list[Kendra]
) -> None:
    leaky = [dict(kendras[0], contactNumber="0000000000"), *kendras[1:]]
    with pytest.raises(SnapshotError, match="contactNumber"):
        _write(tmp_path, products, leaky, AT_1)  # type: ignore[arg-type]
    assert list(tmp_path.iterdir()) == []


def test_snapshot_refuses_phone_in_address(
    tmp_path: Path, products: list[Product], kendras: list[Kendra]
) -> None:
    leaky = [Kendra(**{**kendras[0], "kendraAddress": "Shop, 9876543210"}), *kendras[1:]]
    with pytest.raises(SnapshotError, match="contact_text"):
        _write(tmp_path, products, leaky, AT_1)


def test_refuses_to_overwrite(
    tmp_path: Path, products: list[Product], kendras: list[Kendra]
) -> None:
    _write(tmp_path, products, kendras, AT_1)
    with pytest.raises(SnapshotError, match="already exists"):
        _write(tmp_path, products, kendras, AT_1)


def test_checksum_mismatch_detected(
    tmp_path: Path, products: list[Product], kendras: list[Kendra]
) -> None:
    path = _write(tmp_path, products, kendras, AT_1)
    (path / "products.json").write_text("[]", encoding="utf-8")
    with pytest.raises(SnapshotError, match="checksum"):
        load_snapshot(path)


def test_latest_ignores_tmp_dirs(
    tmp_path: Path, products: list[Product], kendras: list[Kendra]
) -> None:
    first = _write(tmp_path, products, kendras, AT_1)
    second = _write(tmp_path, products, kendras, AT_2)
    (tmp_path / "20991231T000000Z.tmp").mkdir()
    assert list_snapshots(tmp_path) == [first, second]
    assert latest_snapshot(tmp_path) == second


def test_latest_on_missing_dir(tmp_path: Path) -> None:
    assert latest_snapshot(tmp_path / "absent") is None


def test_snapshot_name() -> None:
    assert snapshot_name(AT_2) == "20261004T153005Z"
