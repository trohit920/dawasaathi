"""Interval tests against known values."""

from __future__ import annotations

import pytest
from dawasaathi_evals.intervals import (
    IntervalError,
    binomial_cdf,
    clopper_pearson,
    rule_of_three,
    wilson,
)


def test_rule_of_three_zero_of_thirty() -> None:
    assert rule_of_three(30) == pytest.approx(0.1)


def test_clopper_pearson_zero_of_thirty_upper() -> None:
    lower, upper = clopper_pearson(0, 30)
    assert lower == 0.0
    assert round(upper, 4) == 0.1157


@pytest.mark.parametrize(
    ("k", "n", "lower", "upper"),
    [(5, 10, 0.1871, 0.8129), (30, 30, 0.8843, 1.0), (1, 100, 0.0003, 0.0545)],
)
def test_clopper_pearson_known(k: int, n: int, lower: float, upper: float) -> None:
    lo, hi = clopper_pearson(k, n)
    assert round(lo, 4) == pytest.approx(lower, abs=1e-4)
    assert round(hi, 4) == pytest.approx(upper, abs=1e-4)


@pytest.mark.parametrize(
    ("k", "n", "lower", "upper"), [(5, 10, 0.2366, 0.7634), (0, 30, 0.0, 0.1135)]
)
def test_wilson_known(k: int, n: int, lower: float, upper: float) -> None:
    lo, hi = wilson(k, n)
    assert lo == pytest.approx(lower, abs=1e-4)
    assert hi == pytest.approx(upper, abs=1e-4)


@pytest.mark.parametrize(
    ("k", "n", "p", "expected"),
    [(0, 1, 0.5, 0.5), (1, 2, 0.5, 0.75), (-1, 5, 0.5, 0.0), (5, 5, 0.3, 1.0), (2, 4, 0.0, 1.0)],
)
def test_binomial_cdf(k: int, n: int, p: float, expected: float) -> None:
    assert binomial_cdf(k, n, p) == pytest.approx(expected)


@pytest.mark.parametrize(("k", "n"), [(-1, 10), (11, 10), (0, -1)])
def test_invalid_counts(k: int, n: int) -> None:
    with pytest.raises(IntervalError):
        clopper_pearson(k, n)


def test_rule_of_three_needs_positive_n() -> None:
    with pytest.raises(IntervalError):
        rule_of_three(0)
