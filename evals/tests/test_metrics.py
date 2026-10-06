"""Metric function tests."""

from __future__ import annotations

import pytest
from dawasaathi_evals.errors import MetricError
from dawasaathi_evals.metrics import (
    Proportion,
    abstention_rate,
    field_accuracy,
    percentile,
    safe_match_precision,
    user_correction_rate,
)


def test_field_accuracy_counts_pairs() -> None:
    pred = [{"molecule": "a", "value": "5"}, {"molecule": "b", "value": "9"}]
    truth = [{"molecule": "a", "value": "5"}, {"molecule": "b", "value": "10"}]
    result = field_accuracy(pred, truth, ["molecule", "value"])
    assert (result.successes, result.n, result.value) == (3, 4, 0.75)


def test_field_accuracy_length_mismatch() -> None:
    with pytest.raises(MetricError):
        field_accuracy([{}], [], ["x"])


@pytest.mark.parametrize(
    ("statuses", "expected"),
    [
        (["MATCH", "NO_SAFE_MATCH"], 0.5),
        ([], None),
        (["MATCH"], 0.0),
        (["MATCH", "CANNOT_VERIFY", "NOT_IN_CATALOGUE", "INVALID_INPUT"], 0.75),
    ],
)
def test_abstention_rate(statuses: list[str], expected: float | None) -> None:
    assert abstention_rate(statuses).value == expected


def test_precision_and_correction() -> None:
    assert safe_match_precision(9, 10).value == 0.9
    assert user_correction_rate([True, False, False, False]).value == 0.25
    assert Proportion(0, 0).value is None


@pytest.mark.parametrize(
    ("values", "q", "expected"),
    [
        ([1.0, 2.0, 3.0, 4.0], 50.0, 2.0),
        ([1.0, 2.0, 3.0, 4.0], 95.0, 4.0),
        ([5.0], 0.0, 5.0),
        ([], 50.0, None),
    ],
)
def test_percentile(values: list[float], q: float, expected: float | None) -> None:
    assert percentile(values, q) == expected


def test_percentile_bounds() -> None:
    with pytest.raises(MetricError):
        percentile([1.0], 101.0)
