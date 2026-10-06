"""Snapshot storage: atomic write, checked read and latest lookup (I/O adapter).

A snapshot is a directory data/snapshots/<YYYYMMDDTHHMMSSZ>/ holding products.json,
kendras.json and meta.json. Files are written into a temporary directory that is
renamed into place, and writing is refused if any row carries a contact-like key.
"""

from __future__ import annotations

import hashlib
import json
import re
import shutil
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Final, cast

from dawasaathi_data.config import (
    KENDRAS_FILE,
    META_FILE,
    PRODUCTS_FILE,
    SNAPSHOT_DIR_FORMAT,
    TOOL_VERSION,
)
from dawasaathi_data.errors import SnapshotError
from dawasaathi_data.models import Kendra, Product, SnapshotMeta
from dawasaathi_data.pii import find_pii_keys

SNAPSHOT_NAME: Final = re.compile(r"^\d{8}T\d{6}Z$")
TMP_SUFFIX: Final = ".tmp"
JSON_SEPARATORS: Final = (",", ":")


@dataclass(frozen=True)
class SourceInfo:
    """Where and when one file's rows were fetched."""

    source_url: str
    fetched_at_utc: str


@dataclass(frozen=True)
class Snapshot:
    """A loaded snapshot."""

    path: Path
    products: list[Product]
    kendras: list[Kendra]
    meta: dict[str, object]


def _encode(rows: Sequence[Mapping[str, object]]) -> bytes:
    """Serialise rows deterministically as compact UTF-8 JSON."""
    return json.dumps(list(rows), ensure_ascii=False, separators=JSON_SEPARATORS).encode("utf-8")


def _meta_for(payload: bytes, rows: int, source: SourceInfo) -> SnapshotMeta:
    """Build provenance metadata for one serialised file."""
    return SnapshotMeta(
        source_url=source.source_url,
        fetched_at_utc=source.fetched_at_utc,
        row_count=rows,
        sha256=hashlib.sha256(payload).hexdigest(),
        tool_version=TOOL_VERSION,
    )


def snapshot_name(fetched_at_utc: str) -> str:
    """Return the snapshot directory name for an ISO-8601 Z timestamp."""
    moment = datetime.fromisoformat(fetched_at_utc.replace("Z", "+00:00"))
    return moment.strftime(SNAPSHOT_DIR_FORMAT)


def write_snapshot(
    base_dir: Path,
    products: tuple[Sequence[Product], SourceInfo],
    kendras: tuple[Sequence[Kendra], SourceInfo],
    extra_meta: Mapping[str, object],
) -> Path:
    """Write a snapshot atomically and return its directory; refuse rows with PII keys."""
    product_rows, product_source = products
    kendra_rows, kendra_source = kendras
    leaked = find_pii_keys([*kendra_rows, *product_rows])
    if leaked:
        msg = f"refusing to write snapshot: PII keys present {sorted(leaked)}"
        raise SnapshotError(msg)
    final_dir = base_dir / snapshot_name(product_source.fetched_at_utc)
    if final_dir.exists():
        msg = f"snapshot already exists: {final_dir}"
        raise SnapshotError(msg)
    product_bytes, kendra_bytes = _encode(product_rows), _encode(kendra_rows)
    meta = {
        "products": _meta_for(product_bytes, len(product_rows), product_source),
        "kendras": _meta_for(kendra_bytes, len(kendra_rows), kendra_source),
        **extra_meta,
    }
    tmp_dir = base_dir / f"{final_dir.name}{TMP_SUFFIX}"
    shutil.rmtree(tmp_dir, ignore_errors=True)
    tmp_dir.mkdir(parents=True)
    (tmp_dir / PRODUCTS_FILE).write_bytes(product_bytes)
    (tmp_dir / KENDRAS_FILE).write_bytes(kendra_bytes)
    (tmp_dir / META_FILE).write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n")
    tmp_dir.replace(final_dir)
    return final_dir


def _read_checked(path: Path, expected: Mapping[str, object]) -> list[dict[str, object]]:
    """Read a JSON list file and verify its sha256 against the metadata."""
    payload = path.read_bytes()
    if hashlib.sha256(payload).hexdigest() != expected.get("sha256"):
        msg = f"checksum mismatch for {path}"
        raise SnapshotError(msg)
    rows = json.loads(payload)
    if not isinstance(rows, list):
        msg = f"{path} does not contain a JSON list"
        raise SnapshotError(msg)
    return cast("list[dict[str, object]]", rows)


def load_snapshot(path: Path) -> Snapshot:
    """Load and checksum-verify a snapshot directory."""
    meta_path = path / META_FILE
    if not meta_path.is_file():
        msg = f"no {META_FILE} in {path}"
        raise SnapshotError(msg)
    meta = cast("dict[str, object]", json.loads(meta_path.read_text(encoding="utf-8")))
    product_meta = cast("Mapping[str, object]", meta.get("products", {}))
    kendra_meta = cast("Mapping[str, object]", meta.get("kendras", {}))
    products = cast("list[Product]", _read_checked(path / PRODUCTS_FILE, product_meta))
    kendras = cast("list[Kendra]", _read_checked(path / KENDRAS_FILE, kendra_meta))
    return Snapshot(path=path, products=products, kendras=kendras, meta=meta)


def list_snapshots(base_dir: Path) -> list[Path]:
    """Return complete snapshot directories, oldest first."""
    if not base_dir.is_dir():
        return []
    return sorted(
        p for p in base_dir.iterdir() if p.is_dir() and SNAPSHOT_NAME.fullmatch(p.name) is not None
    )


def latest_snapshot(base_dir: Path) -> Path | None:
    """Return the newest complete snapshot directory, or None."""
    snapshots = list_snapshots(base_dir)
    return snapshots[-1] if snapshots else None
