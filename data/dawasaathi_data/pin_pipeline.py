"""PIN directory stage: load both sources, validate, and write one PIN snapshot.

The stage fails (no snapshot) when the parsed directory is implausibly small, so a
truncated download can never replace a good snapshot.
"""

from __future__ import annotations

import logging
from datetime import UTC, datetime
from pathlib import Path
from typing import Final

from dawasaathi_data.config import (
    GEONAMES_ATTRIBUTION,
    INDIA_POST_ATTRIBUTION,
    INDIA_POST_RESOURCE_URL,
    INDIA_POST_SOURCE_UPDATED,
)
from dawasaathi_data.errors import ValidationFailedError
from dawasaathi_data.fetch_pins import load_geonames, load_india_post
from dawasaathi_data.pin_directory import build_pin_directory
from dawasaathi_data.pin_snapshot import write_pin_snapshot
from dawasaathi_data.pin_sources import parse_geonames, parse_india_post

logger = logging.getLogger(__name__)

MIN_PINS: Final = 15_000
MIN_OFFICES: Final = 100_000


def run_fetch_pins(
    base_dir: Path, india_post_file: Path | None, geonames_file: Path | None
) -> Path:
    """Fetch, validate and snapshot the PIN directory; return the snapshot path."""
    fetched_at = datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
    india_post = load_india_post(india_post_file)
    geonames = load_geonames(geonames_file)
    offices, bad_pins = parse_india_post(india_post.text)
    places = parse_geonames(geonames.text.splitlines())
    records, report = build_pin_directory(offices, places)
    if len(offices) < MIN_OFFICES or len(records) < MIN_PINS:
        msg = f"PIN directory too small: offices={len(offices)} pins={len(records)}"
        raise ValidationFailedError(msg)
    report = {**report, "rejected_bad_pin_rows": bad_pins, "geonames_places": len(places)}
    logger.info(
        "pin directory offices=%d pins=%d with_coordinates=%s",
        len(offices),
        len(records),
        report["pins_with_coordinates"],
    )
    sources = {
        "india_post": {
            "source_url": india_post.source_url,
            "official_resource": INDIA_POST_RESOURCE_URL,
            "source_updated": INDIA_POST_SOURCE_UPDATED,
            "sha256": india_post.sha256,
            "licence": "GODL-India",
            "attribution": INDIA_POST_ATTRIBUTION,
        },
        "geonames": {
            "source_url": geonames.source_url,
            "sha256": geonames.sha256,
            "licence": "CC-BY-4.0",
            "attribution": GEONAMES_ATTRIBUTION,
        },
    }
    return write_pin_snapshot(base_dir, fetched_at, records, report, sources)
