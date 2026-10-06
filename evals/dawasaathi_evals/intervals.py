"""Confidence intervals for proportions (pure).

Wilson score interval, exact Clopper-Pearson interval (by bisection on the binomial
CDF, no scipy) and the rule of three for zero observed events.
"""

from __future__ import annotations

import math
from typing import Final

Z_95: Final = 1.959963984540054
BISECTION_STEPS: Final = 100
RULE_OF_THREE: Final = 3.0
HALF: Final = 0.5


class IntervalError(ValueError):
    """Counts or parameters are invalid for an interval."""


def binomial_cdf(k: int, n: int, p: float) -> float:
    """P(X <= k) for X ~ Binomial(n, p), computed in log space for stability."""
    if k < 0:
        return 0.0
    if k >= n:
        return 1.0
    if p <= 0.0:
        return 1.0
    if p >= 1.0:
        return 0.0
    total = 0.0
    log_p, log_q = math.log(p), math.log1p(-p)
    for i in range(k + 1):
        log_term = (
            math.lgamma(n + 1)
            - math.lgamma(i + 1)
            - math.lgamma(n - i + 1)
            + i * log_p
            + (n - i) * log_q
        )
        total += math.exp(log_term)
    return min(1.0, total)


def _bisect(target: float, k: int, n: int, low: float, high: float, decreasing: bool) -> float:
    """Find p in [low, high] with cdf(k; n, p) == target by bisection."""
    for _ in range(BISECTION_STEPS):
        mid = (low + high) * HALF
        value = binomial_cdf(k, n, mid)
        if (value > target) == decreasing:
            low = mid
        else:
            high = mid
    return (low + high) * HALF


def clopper_pearson(successes: int, n: int, confidence: float = 0.95) -> tuple[float, float]:
    """Exact two-sided interval for a binomial proportion."""
    _validate(successes, n)
    alpha = 1.0 - confidence
    lower = 0.0 if successes == 0 else 1.0 - _bisect(alpha / 2, n - successes, n, 0.0, 1.0, True)
    upper = 1.0 if successes == n else _bisect(alpha / 2, successes, n, 0.0, 1.0, True)
    return lower, upper


def wilson(successes: int, n: int, z: float = Z_95) -> tuple[float, float]:
    """Wilson score interval."""
    _validate(successes, n)
    if n == 0:
        return 0.0, 1.0
    p = successes / n
    denom = 1 + z * z / n
    centre = (p + z * z / (2 * n)) / denom
    half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / denom
    return max(0.0, centre - half), min(1.0, centre + half)


def rule_of_three(n: int) -> float:
    """Approximate 95% upper bound on an event rate when 0 of n events were observed."""
    if n <= 0:
        msg = "n must be positive"
        raise IntervalError(msg)
    return RULE_OF_THREE / n


def _validate(successes: int, n: int) -> None:
    """Reject impossible counts."""
    if n < 0 or successes < 0 or successes > n:
        msg = f"invalid counts: {successes}/{n}"
        raise IntervalError(msg)
