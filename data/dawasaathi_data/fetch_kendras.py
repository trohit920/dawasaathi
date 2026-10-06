"""Fetch Kendra lists state by state, dropping PII at ingestion.

States come from getAllStateOfIndia (the site's own state list); if that fails, state
ids 1..40 are probed and empty ones recorded. Each row passes through drop_pii before
it is kept, so contact fields never reach memory beyond the raw response.
"""

from __future__ import annotations

import logging
from collections.abc import Mapping
from typing import Final, Literal

from dawasaathi_data.config import (
    BASE_URL,
    KENDRA_LIST_KEY,
    KENDRA_PAGE_SIZE_ALL,
    KENDRAS_PATH,
    STATE_ID_FALLBACK_RANGE,
    STATES_LIST_KEY,
    STATES_PATH,
)
from dawasaathi_data.errors import DataFetchError, SchemaDriftError
from dawasaathi_data.http_client import JanAushadhiClient
from dawasaathi_data.models import RawKendra, StateFetchResult, StateInfo
from dawasaathi_data.pii import drop_pii

logger = logging.getLogger(__name__)

KENDRAS_URL: Final = BASE_URL + KENDRAS_PATH


def kendra_payload(state_code: int) -> dict[str, object]:
    """Return the request body the public site sends for one state's Kendras."""
    return {
        "pageIndex": 0,
        "pageSize": KENDRA_PAGE_SIZE_ALL,
        "stateId": str(state_code),
        "districtId": "",
        "pinCode": 0,
        "storeCode": "",
    }


def parse_states(body: Mapping[str, object]) -> list[StateInfo]:
    """Extract (stateCode, name) pairs from the state list response."""
    entries = body.get(STATES_LIST_KEY)
    if not isinstance(entries, list):
        msg = f"state response has no {STATES_LIST_KEY} list"
        raise SchemaDriftError(msg)
    states: list[StateInfo] = []
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        code, name = entry.get("stateCode"), entry.get("stateNameInEnglish")
        if isinstance(code, int) and isinstance(name, str):
            states.append(StateInfo(stateCode=code, name=name))
    if not states:
        msg = "state list is empty"
        raise SchemaDriftError(msg)
    return sorted(states, key=lambda s: s["stateCode"])


def parse_kendra_rows(body: Mapping[str, object]) -> list[RawKendra]:
    """Extract Kendra rows from a response and drop PII from each row immediately."""
    inner = body.get("responseBody")
    if inner is None:
        return []
    if not isinstance(inner, dict):
        msg = "Kendra response body is not an object"
        raise SchemaDriftError(msg)
    rows = inner.get(KENDRA_LIST_KEY)
    if rows is None:
        return []
    if not isinstance(rows, list):
        msg = f"{KENDRA_LIST_KEY} is not a list"
        raise SchemaDriftError(msg)
    return [drop_pii(row) for row in rows if isinstance(row, dict)]


def discover_states(client: JanAushadhiClient) -> tuple[list[StateInfo], str]:
    """Return the state list and how it was obtained ("state_list" or "fallback_range")."""
    try:
        return parse_states(client.get_json(STATES_PATH)), "state_list"
    except (DataFetchError, SchemaDriftError) as error:
        logger.warning("state list unavailable (%s); probing ids 1..40", error)
        fallback = [StateInfo(stateCode=i, name=f"stateId {i}") for i in STATE_ID_FALLBACK_RANGE]
        return fallback, "fallback_range"


def fetch_kendras(
    client: JanAushadhiClient, states: list[StateInfo]
) -> tuple[dict[int, list[RawKendra]], list[StateFetchResult]]:
    """Fetch every state's Kendras sequentially; a failed state is recorded, not fatal."""
    rows_by_state: dict[int, list[RawKendra]] = {}
    results: list[StateFetchResult] = []
    for state in states:
        code = state["stateCode"]
        try:
            rows = parse_kendra_rows(client.post_json(KENDRAS_PATH, kendra_payload(code)))
        except DataFetchError as error:
            logger.error("kendras state=%d failed: %s", code, error)
            results.append(
                StateFetchResult(stateCode=code, name=state["name"], rows=0, status="failed")
            )
            continue
        rows_by_state[code] = rows
        status: Literal["ok", "empty"] = "ok" if rows else "empty"
        results.append(
            StateFetchResult(stateCode=code, name=state["name"], rows=len(rows), status=status)
        )
        logger.info("kendras state=%d name=%s rows=%d", code, state["name"], len(rows))
    return rows_by_state, results
