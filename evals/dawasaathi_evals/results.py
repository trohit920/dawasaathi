"""results.json writer (I/O) and metric record builders (pure).

Every metric has the same shape: value (or null), status measured / pending /
structural_invariant, n, ci95, method, dataset, measured_at_utc and machine. Writers
merge by key, so the TypeScript and Python evaluations share one file.
"""

from __future__ import annotations

import json
from datetime import UTC, datetime
from pathlib import Path
from typing import TypedDict

from dawasaathi_evals.config import RESULTS_PATH, machine_description


class Metric(TypedDict):
    """One metric record."""

    value: float | None
    status: str
    n: int | None
    ci95: list[float] | None
    method: str
    dataset: str
    measured_at_utc: str | None
    machine: str | None


def utc_now() -> str:
    """Current UTC time as ISO-8601 Z (seconds)."""
    return datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def measured(
    value: float, n: int, method: str, dataset: str, ci95: tuple[float, float] | None = None
) -> Metric:
    """A measured metric."""
    return Metric(
        value=value,
        status="measured",
        n=n,
        ci95=None if ci95 is None else [round(ci95[0], 6), round(ci95[1], 6)],
        method=method,
        dataset=dataset,
        measured_at_utc=utc_now(),
        machine=machine_description(),
    )


def pending(reason: str, method: str, dataset: str) -> Metric:
    """A metric that cannot be measured yet; value is always null."""
    return Metric(
        value=None,
        status="pending",
        n=None,
        ci95=None,
        method=f"{method} (pending: {reason})",
        dataset=dataset,
        measured_at_utc=None,
        machine=None,
    )


def merge_metrics(new: dict[str, Metric], path: Path = RESULTS_PATH) -> dict[str, object]:
    """Merge metrics into results.json by key and write it back; returns the document."""
    document: dict[str, object] = (
        json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    )
    metrics = document.get("metrics")
    merged: dict[str, object] = dict(metrics) if isinstance(metrics, dict) else {}
    merged.update(new)
    document["metrics"] = dict(sorted(merged.items()))
    document["generated_by"] = (
        "npm run evals (scripts/matcher-eval.ts + python -m dawasaathi_evals)"
    )
    path.write_text(json.dumps(document, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return document
