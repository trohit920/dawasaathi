"""Evaluation metrics (pure).

Field accuracy, safe-match precision, abstention rate, user-correction rate and
nearest-rank percentiles. Inputs are plain records; no I/O.
"""

from __future__ import annotations

import math
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Final

from dawasaathi_evals.errors import MetricError

PERCENT: Final = 100.0


@dataclass(frozen=True)
class Proportion:
    """A count-based proportion."""

    successes: int
    n: int

    @property
    def value(self) -> float | None:
        """The proportion, or None when n is 0."""
        return None if self.n == 0 else self.successes / self.n


def field_accuracy(
    predicted: Sequence[Mapping[str, object]],
    truth: Sequence[Mapping[str, object]],
    fields: Sequence[str],
) -> Proportion:
    """Share of (record, field) pairs where the prediction equals the truth exactly."""
    if len(predicted) != len(truth):
        msg = "predicted and truth must have the same length"
        raise MetricError(msg)
    correct = sum(
        1 for p, t in zip(predicted, truth, strict=True) for f in fields if p.get(f) == t.get(f)
    )
    return Proportion(correct, len(truth) * len(fields))


def safe_match_precision(returned_correct: int, returned_total: int) -> Proportion:
    """Of all products returned as MATCH, the share that are truly identical."""
    return Proportion(returned_correct, returned_total)


def abstention_rate(statuses: Sequence[str]) -> Proportion:
    """Share of cases where the system abstained (anything but MATCH)."""
    return Proportion(sum(1 for s in statuses if s != "MATCH"), len(statuses))


def user_correction_rate(edited: Sequence[bool]) -> Proportion:
    """Share of confirmations where the user edited the reading first."""
    return Proportion(sum(1 for e in edited if e), len(edited))


def percentile(values: Sequence[float], q: float) -> float | None:
    """Nearest-rank percentile (q in 0..100); None for no values."""
    if not values:
        return None
    if not 0.0 <= q <= PERCENT:
        msg = "q must be within 0..100"
        raise MetricError(msg)
    ordered = sorted(values)
    rank = max(1, math.ceil(q / PERCENT * len(ordered)))
    return ordered[rank - 1]
