"""Fetch the full Jan Aushadhi product list (I/O via the client, parsing pure).

One POST with a page size larger than the catalogue; the response must report
isLastPage and a totalElement equal to the rows received, otherwise pages are walked.
"""

from __future__ import annotations

import logging
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Final, cast

from dawasaathi_data.config import BASE_URL, PRODUCT_LIST_KEY, PRODUCT_PAGE_SIZE, PRODUCTS_PATH
from dawasaathi_data.errors import SchemaDriftError, ValidationFailedError
from dawasaathi_data.http_client import JanAushadhiClient

logger = logging.getLogger(__name__)

PRODUCTS_URL: Final = BASE_URL + PRODUCTS_PATH
MAX_PAGES: Final = 50


@dataclass(frozen=True)
class ProductPage:
    """One parsed page of the product list."""

    rows: list[Mapping[str, object]]
    is_last_page: bool
    total_elements: int | None


def product_payload(page_index: int) -> dict[str, object]:
    """Return the request body the public site sends for the product list."""
    return {
        "pageIndex": page_index,
        "pageSize": PRODUCT_PAGE_SIZE,
        "searchText": "",
        "columnName": "id",
        "orderBy": "asc",
    }


def parse_product_page(body: Mapping[str, object]) -> ProductPage:
    """Extract rows and paging flags from a product response body."""
    inner = body.get("responseBody")
    if not isinstance(inner, dict):
        msg = "product response has no responseBody object"
        raise SchemaDriftError(msg)
    rows = inner.get(PRODUCT_LIST_KEY)
    if not isinstance(rows, list) or not all(isinstance(r, dict) for r in rows):
        msg = f"product response has no {PRODUCT_LIST_KEY} list of objects"
        raise SchemaDriftError(msg)
    total = inner.get("totalElement")
    return ProductPage(
        rows=cast("list[Mapping[str, object]]", rows),
        is_last_page=inner.get("isLastPage") is True,
        total_elements=total if isinstance(total, int) else None,
    )


def fetch_products(client: JanAushadhiClient) -> list[Mapping[str, object]]:
    """Fetch every product row, walking pages only if the first page is not complete."""
    rows: list[Mapping[str, object]] = []
    total: int | None = None
    for page_index in range(MAX_PAGES):
        page = parse_product_page(client.post_json(PRODUCTS_PATH, product_payload(page_index)))
        rows.extend(page.rows)
        total = page.total_elements if page.total_elements is not None else total
        logger.info(
            "products page=%d rows=%d total=%s last=%s",
            page_index, len(page.rows), total, page.is_last_page,
        )  # fmt: skip
        if page.is_last_page or not page.rows:
            break
    if total is not None and total != len(rows):
        msg = f"product count mismatch: totalElement={total}, received={len(rows)}"
        raise ValidationFailedError(msg)
    return rows
