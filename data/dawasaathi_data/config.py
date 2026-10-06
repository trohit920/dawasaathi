"""Static configuration for the Jan Aushadhi data pipeline.

Endpoints, politeness limits, validation bounds and snapshot locations live here so the
fetch, validation and snapshot modules contain no literals.
"""

from __future__ import annotations

from pathlib import Path
from typing import Final

TOOL_VERSION: Final = "0.1.0"
SEED: Final = 42

BASE_URL: Final = "https://janaushadhi.gov.in:8443/"
GUEST_TOKEN_PATH: Final = "auth/generateGuestToken"  # noqa: S105 (URL path, not a secret)
PRODUCTS_PATH: Final = "api/v1/website/getAllProductForWeb"
KENDRAS_PATH: Final = "api/v1/website/getAllKendraByStateDistrict"
STATES_PATH: Final = "api/kendra/getAllStateOfIndia"
USER_AGENT: Final = f"DawaSaathi-data-sync/{TOOL_VERSION} (+repository URL pending)"

REQUEST_DELAY_SECONDS: Final = 1.5
TIMEOUT_SECONDS: Final = 30.0
MAX_RETRIES: Final = 2
BACKOFF_BASE_SECONDS: Final = 3.0
TOKEN_REFRESH_MARGIN_SECONDS: Final = 60

PRODUCT_PAGE_SIZE: Final = 3000
KENDRA_PAGE_SIZE_ALL: Final = 0
STATE_ID_FALLBACK_RANGE: Final = range(1, 41)

PRODUCT_LIST_KEY: Final = "newProductResponsesList"
KENDRA_LIST_KEY: Final = "addKendraResponseList"
STATES_LIST_KEY: Final = "data"

INDIA_LAT_MIN: Final = 6.0
INDIA_LAT_MAX: Final = 37.6
INDIA_LNG_MIN: Final = 68.0
INDIA_LNG_MAX: Final = 97.5
PIN_PATTERN: Final = r"^[1-9][0-9]{5}$"
PIN_PREFIX_LENGTHS: Final = (4, 3)

SURGICAL_GROUP: Final = "Surgical & Medical Consumables"
NULL_STRING: Final = "null"

REPO_ROOT: Final = Path(__file__).resolve().parents[2]
SNAPSHOT_DIR: Final = REPO_ROOT / "data" / "snapshots"
SNAPSHOT_DIR_FORMAT: Final = "%Y%m%dT%H%M%SZ"
PRODUCTS_FILE: Final = "products.json"
KENDRAS_FILE: Final = "kendras.json"
META_FILE: Final = "meta.json"

# PIN directory (fix-9). India Post is primary; GeoNames supplies tehsils and a cross-check.
INDIA_POST_RESOURCE_URL: Final = (
    "https://www.data.gov.in/resource/all-india-pincode-directory-till-last-month"
)
INDIA_POST_MIRROR_URL: Final = (
    "https://raw.githubusercontent.com/devzoy/indian-pincode/"
    "26b2265ea539f9161911a2b27cce065eafbf8279/data/raw-data.csv.gz"
)
INDIA_POST_MIRROR_SHA256: Final = "53a708b501d1ffeb56e2b2a3d165535edb3db0a1669f4eb96467121629603385"
INDIA_POST_SOURCE_UPDATED: Final = "2025-10-03"
INDIA_POST_ATTRIBUTION: Final = (
    "Department of Posts, Ministry of Communications, Government of India: All India "
    "Pincode Directory till last month, Open Government Data (OGD) Platform India, "
    "https://www.data.gov.in/resource/all-india-pincode-directory-till-last-month. "
    "Published under the Government Open Data License - India, https://www.data.gov.in/Godl"
)
GEONAMES_ZIP_URL: Final = "https://download.geonames.org/export/zip/IN.zip"
GEONAMES_MEMBER: Final = "IN.txt"
GEONAMES_ATTRIBUTION: Final = (
    "Postal code data from GeoNames (https://www.geonames.org), licensed under CC BY 4.0"
)
PIN_DOWNLOAD_TIMEOUT_SECONDS: Final = 120.0
PIN_SNAPSHOT_DIR: Final = SNAPSHOT_DIR / "pins"
PIN_RECORDS_FILE: Final = "pins.json"
PIN_REPORT_FILE: Final = "report.json"
