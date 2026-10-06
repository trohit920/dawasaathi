"""Fetch and decode the PIN directory sources (thin I/O adapter plus pure decoders).

India Post's directory comes from a local official CSV download when the operator
passes one, else from a byte-pinned mirror whose SHA-256 must equal the recorded hash
of the official API export. GeoNames IN.zip is fetched from GeoNames and its hash is
recorded. No PII exists in either source (post office names and places only).
"""

from __future__ import annotations

import gzip
import hashlib
import io
import logging
import zipfile
from dataclasses import dataclass
from pathlib import Path

import httpx

from dawasaathi_data.config import (
    GEONAMES_MEMBER,
    GEONAMES_ZIP_URL,
    INDIA_POST_MIRROR_SHA256,
    INDIA_POST_MIRROR_URL,
    PIN_DOWNLOAD_TIMEOUT_SECONDS,
    USER_AGENT,
)
from dawasaathi_data.errors import DataFetchError, ValidationFailedError

logger = logging.getLogger(__name__)

GZIP_MAGIC = b"\x1f\x8b"


@dataclass(frozen=True)
class SourceText:
    """Decoded text of one source with its provenance."""

    text: str
    source_url: str
    sha256: str


def sha256_hex(payload: bytes) -> str:
    """SHA-256 of bytes as lowercase hex."""
    return hashlib.sha256(payload).hexdigest()


def decode_india_post(payload: bytes, source_url: str, expected_sha256: str | None) -> SourceText:
    """Gunzip if needed, check the hash of the CSV bytes when one is expected, decode UTF-8."""
    raw = gzip.decompress(payload) if payload.startswith(GZIP_MAGIC) else payload
    digest = sha256_hex(raw)
    if expected_sha256 is not None and digest != expected_sha256:
        msg = f"India Post CSV hash {digest} does not match the pinned {expected_sha256}"
        raise ValidationFailedError(msg)
    return SourceText(text=raw.decode("utf-8-sig"), source_url=source_url, sha256=digest)


def decode_geonames(payload: bytes, source_url: str) -> SourceText:
    """Extract IN.txt from the GeoNames zip."""
    try:
        with zipfile.ZipFile(io.BytesIO(payload)) as archive:
            raw = archive.read(GEONAMES_MEMBER)
    except (zipfile.BadZipFile, KeyError) as error:
        msg = f"GeoNames archive unusable: {error}"
        raise DataFetchError(msg) from error
    return SourceText(text=raw.decode("utf-8"), source_url=source_url, sha256=sha256_hex(payload))


def download(url: str) -> bytes:
    """GET a URL politely and return the body, or raise DataFetchError."""
    try:
        response = httpx.get(
            url,
            headers={"User-Agent": USER_AGENT},
            timeout=PIN_DOWNLOAD_TIMEOUT_SECONDS,
            follow_redirects=True,
        )
        response.raise_for_status()
    except httpx.HTTPError as error:
        msg = f"download failed for {url}: {error}"
        raise DataFetchError(msg) from error
    logger.info("downloaded url=%s bytes=%d", url, len(response.content))
    return response.content


def load_india_post(local_file: Path | None) -> SourceText:
    """India Post CSV from an operator-supplied official file, else the pinned mirror."""
    if local_file is not None:
        return decode_india_post(local_file.read_bytes(), f"file:{local_file.name}", None)
    return decode_india_post(
        download(INDIA_POST_MIRROR_URL), INDIA_POST_MIRROR_URL, INDIA_POST_MIRROR_SHA256
    )


def load_geonames(local_file: Path | None) -> SourceText:
    """GeoNames IN.zip from a local file, else from GeoNames."""
    if local_file is not None:
        return decode_geonames(local_file.read_bytes(), f"file:{local_file.name}")
    return decode_geonames(download(GEONAMES_ZIP_URL), GEONAMES_ZIP_URL)
