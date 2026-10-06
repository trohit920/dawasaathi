"""PIN directory snapshot storage: atomic write, checked read, latest lookup (I/O adapter).

A PIN snapshot is data/snapshots/pins/<YYYYMMDDTHHMMSSZ>/ holding pins.json (records),
report.json (validation counts) and meta.json (sources, hashes, licences and the
attribution lines the app must show).
"""

from __future__ import annotations

import json
import shutil
from collections.abc import Mapping, Sequence
from pathlib import Path
from typing import cast

from dawasaathi_data.config import META_FILE, PIN_RECORDS_FILE, PIN_REPORT_FILE
from dawasaathi_data.errors import SnapshotError
from dawasaathi_data.fetch_pins import sha256_hex
from dawasaathi_data.pin_directory import PinRecord
from dawasaathi_data.snapshot import JSON_SEPARATORS, SNAPSHOT_NAME, TMP_SUFFIX, snapshot_name


def write_pin_snapshot(
    base_dir: Path,
    fetched_at_utc: str,
    records: Sequence[PinRecord],
    report: Mapping[str, object],
    sources: Mapping[str, object],
) -> Path:
    """Write a PIN snapshot atomically and return its directory."""
    final_dir = base_dir / snapshot_name(fetched_at_utc)
    if final_dir.exists():
        msg = f"PIN snapshot already exists: {final_dir}"
        raise SnapshotError(msg)
    payload = json.dumps(list(records), ensure_ascii=False, separators=JSON_SEPARATORS).encode(
        "utf-8"
    )
    meta = {
        "fetched_at_utc": fetched_at_utc,
        "row_count": len(records),
        "sha256": sha256_hex(payload),
        **sources,
    }
    tmp_dir = base_dir / f"{final_dir.name}{TMP_SUFFIX}"
    shutil.rmtree(tmp_dir, ignore_errors=True)
    tmp_dir.mkdir(parents=True)
    (tmp_dir / PIN_RECORDS_FILE).write_bytes(payload)
    (tmp_dir / PIN_REPORT_FILE).write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    (tmp_dir / META_FILE).write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n")
    tmp_dir.replace(final_dir)
    return final_dir


def load_pin_records(path: Path) -> list[PinRecord]:
    """Read and checksum-verify a PIN snapshot's records."""
    meta = cast("dict[str, object]", json.loads((path / META_FILE).read_text(encoding="utf-8")))
    payload = (path / PIN_RECORDS_FILE).read_bytes()
    if sha256_hex(payload) != meta.get("sha256"):
        msg = f"checksum mismatch for {path / PIN_RECORDS_FILE}"
        raise SnapshotError(msg)
    return cast("list[PinRecord]", json.loads(payload))


def latest_pin_snapshot(base_dir: Path) -> Path | None:
    """Newest complete PIN snapshot directory, or None."""
    if not base_dir.is_dir():
        return None
    names = sorted(p for p in base_dir.iterdir() if p.is_dir() and SNAPSHOT_NAME.fullmatch(p.name))
    return names[-1] if names else None
