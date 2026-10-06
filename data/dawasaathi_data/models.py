"""Typed row shapes for raw source rows, cleaned rows and snapshot metadata.

Field names of source data keep the source's camelCase so snapshots stay traceable to
the API; fields derived by this pipeline are also camelCase for consistency.
"""

from __future__ import annotations

from typing import Literal, TypedDict

CoordStatus = Literal["valid", "invalid", "missing"]


class RawProduct(TypedDict):
    """One product row as returned by getAllProductForWeb."""

    productId: int
    drugCode: int
    genericName: str
    groupName: str
    unitSize: str
    mrp: float
    status: int


class Product(TypedDict):
    """A validated product row stored in products.json."""

    productId: int
    drugCode: int
    genericName: str
    genericNameNormalised: str
    groupName: str
    unitSize: str
    mrp: float
    status: int


class RawKendra(TypedDict, total=False):
    """One Kendra row after PII removal, before validation (types as sent by the API)."""

    id: int
    storeCode: str
    pinCode: int | str
    stateId: int
    districtId: int
    stateName: str
    districtName: str
    kendraAddress: str
    createdDate: str | None
    updatedDate: str | None
    status: int
    latitude: str | float | None
    longitude: str | float | None


class Kendra(TypedDict):
    """A validated Kendra row stored in kendras.json (never contains contact fields)."""

    id: int | None
    storeCode: str
    pinCode: str
    pinValid: bool
    stateId: int
    districtId: int | None
    stateName: str
    districtName: str
    kendraAddress: str
    createdDate: str | None
    updatedDate: str | None
    status: int | None
    latitude: float | None
    longitude: float | None
    coordStatus: CoordStatus


class StateInfo(TypedDict):
    """A state or union territory as listed by getAllStateOfIndia."""

    stateCode: int
    name: str


class SnapshotMeta(TypedDict):
    """Provenance of one snapshot file."""

    source_url: str
    fetched_at_utc: str
    row_count: int
    sha256: str
    tool_version: str


class StateFetchResult(TypedDict):
    """Per-state outcome of the Kendra fetch."""

    stateCode: int
    name: str
    rows: int
    status: Literal["ok", "empty", "failed"]
