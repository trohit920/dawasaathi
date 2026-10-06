"""Domain exceptions for the evals harness."""

from __future__ import annotations


class EvalError(Exception):
    """Base class for evals harness errors."""


class ManifestError(EvalError):
    """The real-photo manifest is malformed."""


class BridgeError(EvalError):
    """The Node matcher CLI failed or returned an unusable line."""


class SealError(EvalError):
    """The sealed test split does not match the manifest."""


class MetricError(EvalError):
    """Metric inputs are inconsistent."""


class CaseShapeError(EvalError):
    """A catalogue composition used to build synthetic cases has an unexpected shape."""
