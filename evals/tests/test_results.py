"""results.json merge and record shape tests (tmp_path only)."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from dawasaathi_evals.results import measured, merge_metrics, pending
from dawasaathi_evals.run_extraction_eval import run as extraction_run


def test_pending_has_null_value() -> None:
    record = pending("no key", "accuracy", "photos")
    assert record["value"] is None
    assert record["status"] == "pending"
    assert "no key" in record["method"]


def test_measured_record_has_no_hostname() -> None:
    record = measured(0.5, 10, "m", "d", (0.1, 0.9))
    assert record["machine"] is not None
    assert record["machine"].startswith("local development machine")
    assert record["ci95"] == [0.1, 0.9]


def test_merge_keeps_other_keys(tmp_path: Path) -> None:
    path = tmp_path / "results.json"
    path.write_text(json.dumps({"metrics": {"ts_metric": {"value": 1}}}), encoding="utf-8")
    merge_metrics({"py_metric": measured(2, 3, "m", "d")}, path)
    metrics = json.loads(path.read_text(encoding="utf-8"))["metrics"]
    assert set(metrics) == {"ts_metric", "py_metric"}


def test_every_extraction_metric_is_pending_without_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    records = extraction_run()
    assert records
    assert all(r["status"] == "pending" and r["value"] is None for r in records.values())
