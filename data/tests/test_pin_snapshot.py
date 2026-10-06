"""Tests for PIN source decoding (hash pinning) and the PIN snapshot round trip."""

from __future__ import annotations

import gzip
import io
import json
import zipfile
from pathlib import Path

import pytest
from dawasaathi_data.errors import DataFetchError, SnapshotError, ValidationFailedError
from dawasaathi_data.fetch_pins import decode_geonames, decode_india_post, sha256_hex
from dawasaathi_data.pin_directory import PinRecord
from dawasaathi_data.pin_snapshot import latest_pin_snapshot, load_pin_records, write_pin_snapshot

CSV = b"officename,pincode\nCholthra SO,175037\n"
RECORD = PinRecord(
    pin="175037",
    areaName="Cholthra",
    tehsil="Sarkaghat",
    district="Mandi",
    state="Himachal Pradesh",
    lat=31.7149,
    lng=76.6898,
    offices=2,
    locatedOffices=1,
    flags=[],
)


def test_india_post_gzip_and_pinned_hash() -> None:
    decoded = decode_india_post(gzip.compress(CSV), "mirror", sha256_hex(CSV))
    assert decoded.text.startswith("officename")
    assert decoded.sha256 == sha256_hex(CSV)


def test_india_post_hash_mismatch_is_refused() -> None:
    with pytest.raises(ValidationFailedError, match="does not match"):
        decode_india_post(CSV, "mirror", "0" * 64)


def test_india_post_local_file_needs_no_hash() -> None:
    assert decode_india_post(CSV, "file:x.csv", None).source_url == "file:x.csv"


def test_geonames_zip_member_and_bad_archive() -> None:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("IN.txt", "IN\t175037\tCholthra\n")
    assert decode_geonames(buffer.getvalue(), "g").text.startswith("IN\t175037")
    with pytest.raises(DataFetchError, match="unusable"):
        decode_geonames(b"not a zip", "g")


def test_snapshot_round_trip_and_checksum(tmp_path: Path) -> None:
    path = write_pin_snapshot(
        tmp_path, "2026-10-05T01:28:29Z", [RECORD], {"pins": 1}, {"india_post": {}}
    )
    assert latest_pin_snapshot(tmp_path) == path
    assert load_pin_records(path) == [RECORD]
    meta = json.loads((path / "meta.json").read_text())
    assert meta["row_count"] == 1
    with pytest.raises(SnapshotError, match="already exists"):
        write_pin_snapshot(tmp_path, "2026-10-05T01:28:29Z", [RECORD], {}, {})
    (path / "pins.json").write_text("[]")
    with pytest.raises(SnapshotError, match="checksum"):
        load_pin_records(path)


def test_latest_without_snapshots(tmp_path: Path) -> None:
    assert latest_pin_snapshot(tmp_path / "missing") is None
