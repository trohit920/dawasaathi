"""Tests for request pacing and guest-token expiry (pure parts of the HTTP adapter)."""

from __future__ import annotations

import base64
import json

import pytest
from dawasaathi_data.config import REQUEST_DELAY_SECONDS, TOKEN_REFRESH_MARGIN_SECONDS
from dawasaathi_data.http_client import RequestPacer, token_expiry, token_needs_refresh


class FakeClock:
    """Deterministic clock whose sleep advances time."""

    def __init__(self) -> None:
        """Start at a fixed time with no sleeps recorded."""
        self.now = 1000.0
        self.slept: list[float] = []

    def clock(self) -> float:
        """Return the current fake time."""
        return self.now

    def sleep(self, seconds: float) -> None:
        """Record the sleep and advance time."""
        self.slept.append(seconds)
        self.now += seconds


def _jwt(claims: dict[str, object]) -> str:
    payload = base64.urlsafe_b64encode(json.dumps(claims).encode()).decode().rstrip("=")
    return f"eyJhbGciOiJIUzI1NiJ9.{payload}.signature"


def _pacer(fake: FakeClock) -> RequestPacer:
    return RequestPacer(clock=fake.clock, sleep=fake.sleep)


def test_pacer_first_request_does_not_wait() -> None:
    fake = FakeClock()
    _pacer(fake).wait()
    assert fake.slept == []


@pytest.mark.parametrize("elapsed", [0.0, 0.4, 1.0, 1.49])
def test_pacer_enforces_minimum_spacing(elapsed: float) -> None:
    fake = FakeClock()
    pacer = _pacer(fake)
    pacer.wait()
    fake.now += elapsed
    pacer.wait()
    assert pacer.min_gap_seconds() == pytest.approx(REQUEST_DELAY_SECONDS)


def test_pacer_no_wait_after_long_gap() -> None:
    fake = FakeClock()
    pacer = _pacer(fake)
    pacer.wait()
    fake.now += 5.0
    gap = pacer.wait()
    assert fake.slept == []
    assert gap == pytest.approx(5.0)


def test_pacer_many_requests_never_faster_than_limit() -> None:
    fake = FakeClock()
    pacer = _pacer(fake)
    for _ in range(40):
        pacer.wait()
    gap = pacer.min_gap_seconds()
    assert gap is not None
    assert gap >= REQUEST_DELAY_SECONDS - 1e-9


def test_min_gap_none_with_single_request() -> None:
    fake = FakeClock()
    pacer = _pacer(fake)
    pacer.wait()
    assert pacer.min_gap_seconds() is None


@pytest.mark.parametrize(
    ("token", "expected"),
    [
        (_jwt({"exp": 1_900_000_000}), 1_900_000_000),
        (_jwt({"sub": "guest"}), None),
        (_jwt({"exp": "soon"}), None),
        ("not-a-jwt", None),
        ("a.%%%.c", None),
    ],
)
def test_token_expiry(token: str, expected: int | None) -> None:
    assert token_expiry(token) == expected


@pytest.mark.parametrize(
    ("token", "now", "expected"),
    [
        (None, 0.0, True),
        (_jwt({"exp": 2000}), 2000 - TOKEN_REFRESH_MARGIN_SECONDS - 1, False),
        (_jwt({"exp": 2000}), 2000 - TOKEN_REFRESH_MARGIN_SECONDS, True),
        (_jwt({"exp": 2000}), 2500, True),
        ("garbage", 0.0, True),
    ],
)
def test_token_needs_refresh(token: str | None, now: float, expected: bool) -> None:
    assert token_needs_refresh(token, now) is expected
