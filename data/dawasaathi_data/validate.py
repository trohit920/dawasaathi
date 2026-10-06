"""Validation and cleaning of fetched product and Kendra rows (pure functions).

Products: unique drugCode, integer ids, non-negative float MRP, non-empty name, plus an
NFKC/NBSP-normalised copy of the name. Kendras: unique storeCode, coordinates parsed to
floats and checked against the India bounding box, 6-digit PIN, "null" strings to None.
Each validator returns the cleaned rows and a count per issue.
"""

from __future__ import annotations

import math
import re
from collections import Counter
from collections.abc import Mapping, Sequence
from typing import Final

from dawasaathi_data.config import (
    INDIA_LAT_MAX,
    INDIA_LAT_MIN,
    INDIA_LNG_MAX,
    INDIA_LNG_MIN,
    NULL_STRING,
    PIN_PATTERN,
    SURGICAL_GROUP,
)
from dawasaathi_data.errors import SchemaDriftError, ValidationFailedError
from dawasaathi_data.models import CoordStatus, Kendra, Product, RawKendra
from dawasaathi_data.text import normalise_name

ACTIVE_STATUS: Final = 1
PERCENT: Final = 100.0
PCT_DECIMALS: Final = 2
PIN_REGEX: Final = re.compile(PIN_PATTERN)
PRODUCT_SOURCE_FIELDS: Final = frozenset(
    {"productId", "drugCode", "genericName", "groupName", "unitSize", "mrp", "status"}
)
PRODUCT_IGNORED_FIELDS: Final = frozenset({"serialNo"})


def _require_int(row: Mapping[str, object], key: str) -> int:
    """Return an integer field or raise SchemaDriftError (bools are rejected)."""
    value = row.get(key)
    if isinstance(value, bool) or not isinstance(value, int):
        msg = f"field {key!r} expected int, got {type(value).__name__}"
        raise SchemaDriftError(msg)
    return value


def _require_str(row: Mapping[str, object], key: str) -> str:
    """Return a string field or raise SchemaDriftError."""
    value = row.get(key)
    if not isinstance(value, str):
        msg = f"field {key!r} expected str, got {type(value).__name__}"
        raise SchemaDriftError(msg)
    return value


def _require_mrp(row: Mapping[str, object]) -> float:
    """Return the MRP as a finite float >= 0 or raise."""
    value = row.get("mrp")
    if isinstance(value, bool) or not isinstance(value, int | float):
        msg = f"field 'mrp' expected number, got {type(value).__name__}"
        raise SchemaDriftError(msg)
    mrp = float(value)
    if not math.isfinite(mrp) or mrp < 0:
        msg = f"mrp must be finite and >= 0, got {mrp} (drugCode {row.get('drugCode')})"
        raise ValidationFailedError(msg)
    return mrp


def clean_product(row: Mapping[str, object]) -> Product:
    """Type-check one raw product row and add the normalised name."""
    unknown = sorted(set(row) - PRODUCT_SOURCE_FIELDS - PRODUCT_IGNORED_FIELDS)
    if unknown:
        msg = f"unknown product fields from source: {', '.join(unknown)}"
        raise SchemaDriftError(msg)
    name = _require_str(row, "genericName")
    return Product(
        productId=_require_int(row, "productId"),
        drugCode=_require_int(row, "drugCode"),
        genericName=name,
        genericNameNormalised=normalise_name(name),
        groupName=_require_str(row, "groupName"),
        unitSize=_require_str(row, "unitSize"),
        mrp=_require_mrp(row),
        status=_require_int(row, "status"),
    )


def validate_products(rows: Sequence[Mapping[str, object]]) -> tuple[list[Product], Counter[str]]:
    """Clean all product rows; raise on duplicate drugCode; count every soft issue."""
    issues: Counter[str] = Counter()
    cleaned: list[Product] = []
    seen: set[int] = set()
    for row in rows:
        product = clean_product(row)
        if product["drugCode"] in seen:
            msg = f"duplicate drugCode {product['drugCode']}"
            raise ValidationFailedError(msg)
        seen.add(product["drugCode"])
        if not product["genericNameNormalised"]:
            issues["empty_name_excluded"] += 1
            continue
        issues["mrp_zero"] += product["mrp"] == 0
        issues["name_changed_by_normalisation"] += (
            product["genericNameNormalised"] != product["genericName"]
        )
        issues["surgical_group"] += product["groupName"] == SURGICAL_GROUP
        issues["status_not_active"] += product["status"] != ACTIVE_STATUS
        cleaned.append(product)
    issues["rows_in"] = len(rows)
    issues["rows_out"] = len(cleaned)
    return cleaned, issues


def _null_to_none(value: object) -> str | None:
    """Map None, empty and the literal string "null" to None; keep other strings."""
    if value is None or (isinstance(value, str) and value.strip() in {"", NULL_STRING}):
        return None
    return str(value)


def parse_coordinate(value: object) -> float | None:
    """Parse a coordinate sent as string or number; None when missing or unparseable."""
    text = _null_to_none(value)
    if text is None:
        return None
    try:
        number = float(text)
    except ValueError:
        return None
    return number if math.isfinite(number) else None


def coord_status(
    raw_lat: object, raw_lng: object
) -> tuple[float | None, float | None, CoordStatus]:
    """Return parsed coordinates and whether they are valid, invalid or missing."""
    if _null_to_none(raw_lat) is None or _null_to_none(raw_lng) is None:
        return None, None, "missing"
    lat, lng = parse_coordinate(raw_lat), parse_coordinate(raw_lng)
    if lat is None or lng is None:
        return None, None, "invalid"
    inside = INDIA_LAT_MIN <= lat <= INDIA_LAT_MAX and INDIA_LNG_MIN <= lng <= INDIA_LNG_MAX
    return lat, lng, "valid" if inside else "invalid"


def _optional_int(row: Mapping[str, object], key: str) -> int | None:
    """Return an integer field or None when absent or not an integer."""
    value = row.get(key)
    return value if isinstance(value, int) and not isinstance(value, bool) else None


def _optional_text(row: Mapping[str, object], key: str) -> str:
    """Return a normalised text field, or "" when absent or null."""
    value = _null_to_none(row.get(key))
    return normalise_name(value) if value is not None else ""


def clean_kendra(row: RawKendra, state_id: int, state_name: str) -> Kendra | None:
    """Clean one PII-free Kendra row; None when it has no storeCode (cannot be keyed)."""
    mapping: Mapping[str, object] = row
    store_code = _optional_text(mapping, "storeCode")
    if not store_code:
        return None
    lat, lng, status = coord_status(mapping.get("latitude"), mapping.get("longitude"))
    pin = str(mapping.get("pinCode", "")).strip()
    return Kendra(
        id=_optional_int(mapping, "id"),
        storeCode=store_code,
        pinCode=pin,
        pinValid=PIN_REGEX.fullmatch(pin) is not None,
        stateId=state_id,
        districtId=_optional_int(mapping, "districtId"),
        stateName=_optional_text(mapping, "stateName") or state_name,
        districtName=_optional_text(mapping, "districtName"),
        kendraAddress=_optional_text(mapping, "kendraAddress"),
        createdDate=_null_to_none(mapping.get("createdDate")),
        updatedDate=_null_to_none(mapping.get("updatedDate")),
        status=_optional_int(mapping, "status"),
        latitude=lat if status == "valid" else None,
        longitude=lng if status == "valid" else None,
        coordStatus=status,
    )


def _count_kendra_issues(issues: Counter[str], row: RawKendra, kendra: Kendra) -> None:
    """Add one kept Kendra's soft issues to the counter."""
    mapping: Mapping[str, object] = row
    issues[f"coord_{kendra['coordStatus']}"] += 1
    issues["pin_invalid"] += not kendra["pinValid"]
    issues["updated_date_null"] += kendra["updatedDate"] is None
    issues["state_name_from_state_list"] += not _optional_text(mapping, "stateName")
    issues["district_name_missing"] += not kendra["districtName"]
    issues["address_missing"] += not kendra["kendraAddress"]
    issues["status_missing"] += kendra["status"] is None


def validate_kendras(
    rows_by_state: Mapping[int, Sequence[RawKendra]],
    state_names: Mapping[int, str] | None = None,
) -> tuple[list[Kendra], Counter[str]]:
    """Clean Kendra rows of all states; drop duplicate or missing storeCodes and count issues.

    ``state_names`` (default: none) supplies the state-list name used when a row's
    own stateName is null; without it such rows get "stateId <n>".
    """
    names = state_names or {}
    issues: Counter[str] = Counter()
    cleaned: list[Kendra] = []
    seen: set[str] = set()
    for state_id in sorted(rows_by_state):
        for row in rows_by_state[state_id]:
            issues["rows_in"] += 1
            kendra = clean_kendra(row, state_id, names.get(state_id, f"stateId {state_id}"))
            if kendra is None:
                issues["missing_store_code_dropped"] += 1
                continue
            if kendra["storeCode"] in seen:
                issues["duplicate_store_code_dropped"] += 1
                continue
            seen.add(kendra["storeCode"])
            _count_kendra_issues(issues, row, kendra)
            cleaned.append(kendra)
    issues["rows_out"] = len(cleaned)
    return cleaned, issues


def coord_validity_by_state(kendras: Sequence[Kendra]) -> dict[str, dict[str, float]]:
    """Return per-state totals and the percentage of rows with valid coordinates."""
    totals: Counter[str] = Counter(k["stateName"] for k in kendras)
    valid: Counter[str] = Counter(k["stateName"] for k in kendras if k["coordStatus"] == "valid")
    return {
        state: {
            "total": float(total),
            "valid": float(valid[state]),
            "valid_pct": round(PERCENT * valid[state] / total, PCT_DECIMALS) if total else 0.0,
        }
        for state, total in sorted(totals.items())
    }


def summarise_snapshot(products: Sequence[Product], kendras: Sequence[Kendra]) -> Counter[str]:
    """Recount invariants of stored rows (used by the validate command)."""
    summary: Counter[str] = Counter()
    summary["products"] = len(products)
    summary["products_duplicate_drug_code"] = len(products) - len({p["drugCode"] for p in products})
    summary["products_mrp_zero"] = sum(p["mrp"] == 0 for p in products)
    summary["products_surgical"] = sum(p["groupName"] == SURGICAL_GROUP for p in products)
    summary["kendras"] = len(kendras)
    summary["kendras_duplicate_store_code"] = len(kendras) - len({k["storeCode"] for k in kendras})
    for kendra in kendras:
        summary[f"kendras_coord_{kendra['coordStatus']}"] += 1
        summary["kendras_pin_invalid"] += not kendra["pinValid"]
    return summary
