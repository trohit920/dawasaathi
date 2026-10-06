"""Polite HTTP client for the Jan Aushadhi website API (I/O adapter).

Uses the same anonymous guest-token flow the public site runs in every browser,
refreshes the token on 401 or near expiry, sends strictly sequential requests with
monotonic-clock spacing of at least REQUEST_DELAY_SECONDS, and backs off on 5xx.
"""

from __future__ import annotations

import base64
import binascii
import json
import logging
import time
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from http import HTTPStatus
from typing import Final, cast

import httpx

from dawasaathi_data.config import (
    BACKOFF_BASE_SECONDS,
    BASE_URL,
    GUEST_TOKEN_PATH,
    MAX_RETRIES,
    REQUEST_DELAY_SECONDS,
    TIMEOUT_SECONDS,
    TOKEN_REFRESH_MARGIN_SECONDS,
    USER_AGENT,
)
from dawasaathi_data.errors import DataFetchError

logger = logging.getLogger(__name__)

JWT_PARTS: Final = 3
BASE64_BLOCK: Final = 4
TOKEN_KEY: Final = "responseBody"  # noqa: S105 (JSON key name, not a secret)
MIN_STARTS_FOR_GAP: Final = 2


@dataclass
class RequestPacer:
    """Enforce a minimum interval between request starts using a monotonic clock."""

    min_interval_seconds: float = REQUEST_DELAY_SECONDS
    clock: Callable[[], float] = time.monotonic
    sleep: Callable[[float], None] = time.sleep
    starts: list[float] = field(default_factory=list)

    def wait(self) -> float:
        """Block until the next request may start; return the gap since the previous start."""
        now = self.clock()
        if self.starts:
            remaining = self.min_interval_seconds - (now - self.starts[-1])
            if remaining > 0:
                self.sleep(remaining)
                now = self.clock()
        gap = now - self.starts[-1] if self.starts else float("inf")
        self.starts.append(now)
        return gap

    def min_gap_seconds(self) -> float | None:
        """Return the smallest observed gap between request starts, or None if < 2 requests."""
        if len(self.starts) < MIN_STARTS_FOR_GAP:
            return None
        return min(b - a for a, b in zip(self.starts, self.starts[1:], strict=False))


def token_expiry(token: str) -> int | None:
    """Return the JWT `exp` claim (epoch seconds) without verifying the signature."""
    parts = token.split(".")
    if len(parts) != JWT_PARTS:
        return None
    payload = parts[1] + "=" * (-len(parts[1]) % BASE64_BLOCK)
    try:
        claims = json.loads(base64.urlsafe_b64decode(payload))
    except (binascii.Error, ValueError):
        return None
    exp = claims.get("exp") if isinstance(claims, dict) else None
    return exp if isinstance(exp, int) else None


def token_needs_refresh(token: str | None, now_epoch: float) -> bool:
    """Return True when there is no token or it expires within the refresh margin."""
    if token is None:
        return True
    exp = token_expiry(token)
    return exp is None or exp - now_epoch <= TOKEN_REFRESH_MARGIN_SECONDS


class JanAushadhiClient:
    """Sequential, rate-limited JSON client with guest-token authentication."""

    def __init__(
        self,
        http: httpx.Client | None = None,
        pacer: RequestPacer | None = None,
        base_url: str = BASE_URL,
    ) -> None:
        """Create a client; defaults to a real httpx client and the standard pacer."""
        self._http = http or httpx.Client(
            timeout=TIMEOUT_SECONDS, headers={"User-Agent": USER_AGENT}
        )
        self.pacer = pacer or RequestPacer()
        self._base_url = base_url
        self._token: str | None = None

    def close(self) -> None:
        """Close the underlying HTTP connection pool."""
        self._http.close()

    def get_json(self, path: str) -> dict[str, object]:
        """GET an authenticated JSON endpoint."""
        return self._authed("GET", path, None)

    def post_json(self, path: str, payload: Mapping[str, object]) -> dict[str, object]:
        """POST a JSON payload to an authenticated endpoint."""
        return self._authed("POST", path, payload)

    def _refresh_token(self) -> str:
        """Fetch a fresh anonymous guest token."""
        body = self._send("GET", GUEST_TOKEN_PATH, None, None)
        token = body.get(TOKEN_KEY)
        if not isinstance(token, str) or not token:
            msg = "guest token response has no token"
            raise DataFetchError(msg)
        self._token = token
        return token

    def _authed(
        self, method: str, path: str, payload: Mapping[str, object] | None
    ) -> dict[str, object]:
        """Send with a valid token, refreshing once on 401."""
        token = self._token
        if token is None or token_needs_refresh(token, time.time()):
            token = self._refresh_token()
        try:
            return self._send(method, path, payload, token)
        except _UnauthorizedError:
            logger.info("token rejected, refreshing", extra={"stage": "auth"})
            return self._send(method, path, payload, self._refresh_token())

    def _send(
        self, method: str, path: str, payload: Mapping[str, object] | None, token: str | None
    ) -> dict[str, object]:
        """Send one logical request with retries on 5xx and transport errors."""
        headers = {"Authorization": f"Bearer {token}"} if token else {}
        last_error = "no attempt made"
        for attempt in range(MAX_RETRIES + 1):
            if attempt:
                self.pacer.sleep(BACKOFF_BASE_SECONDS * 2 ** (attempt - 1))
            gap = self.pacer.wait()
            started = time.monotonic()
            try:
                response = self._http.request(
                    method, self._base_url + path, json=payload, headers=headers
                )
            except httpx.TransportError as error:
                last_error = f"transport error: {error!r}"
                logger.warning("request failed path=%s attempt=%d %s", path, attempt, last_error)
                continue
            elapsed = time.monotonic() - started
            logger.info(
                "request method=%s path=%s status=%d elapsed_s=%.2f gap_s=%.2f",
                method, path, response.status_code, elapsed, gap,
            )  # fmt: skip
            if response.status_code == HTTPStatus.UNAUTHORIZED and token:
                raise _UnauthorizedError
            if response.status_code >= HTTPStatus.INTERNAL_SERVER_ERROR:
                last_error = f"HTTP {response.status_code}"
                continue
            return _json_object(response, path)
        msg = f"{method} {path} failed after {MAX_RETRIES + 1} attempts: {last_error}"
        raise DataFetchError(msg)


class _UnauthorizedError(DataFetchError):
    """Internal signal: the server rejected the token."""


def _json_object(response: httpx.Response, path: str) -> dict[str, object]:
    """Decode a JSON object body or raise DataFetchError."""
    if response.status_code != HTTPStatus.OK:
        msg = f"{path} returned HTTP {response.status_code}"
        raise DataFetchError(msg)
    try:
        body = response.json()
    except ValueError as error:
        msg = f"{path} returned non-JSON body"
        raise DataFetchError(msg) from error
    if not isinstance(body, dict):
        msg = f"{path} returned {type(body).__name__}, expected object"
        raise DataFetchError(msg)
    return cast("dict[str, object]", body)
