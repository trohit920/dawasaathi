"""Command-line runner: runs the selected evaluations and merges results.json."""

from __future__ import annotations

import argparse
import json
import logging
from collections.abc import Sequence
from typing import Final

from dawasaathi_evals import run_extraction_eval, run_latency, run_matcher_eval, run_test_counts
from dawasaathi_evals.config import CATALOGUE_PATH
from dawasaathi_evals.errors import EvalError
from dawasaathi_evals.results import Metric, measured, merge_metrics

logger = logging.getLogger("dawasaathi_evals")
LOG_FORMAT: Final = "%(asctime)s %(levelname)s %(name)s %(message)s"
BUILD_REPORT: Final = CATALOGUE_PATH.parent / "build-report.json"


def coverage() -> dict[str, Metric]:
    """Parse coverage from build-report.json (share of medicine rows parsed)."""
    report = json.loads(BUILD_REPORT.read_text(encoding="utf-8"))
    counts = report["counts"]
    method = "parsed medicine rows / all medicine rows (surgical excluded); unparseable abstain"
    value = counts["parsed"] / counts["medicines"]
    dataset = f"catalogue snapshot {report['snapshot']}"
    return {"catalogue_parse_coverage": measured(value, counts["medicines"], method, dataset)}


def main(argv: Sequence[str] | None = None) -> int:
    """Run evaluations; returns a process exit code."""
    logging.basicConfig(level=logging.INFO, format=LOG_FORMAT)
    parser = argparse.ArgumentParser(prog="dawasaathi_evals")
    parser.add_argument(
        "what",
        nargs="?",
        default="all",
        choices=["all", "matcher", "latency", "extraction", "tests"],
    )
    what = parser.parse_args(argv).what
    metrics: dict[str, Metric] = {}
    try:
        if what in {"all", "matcher"}:
            metrics |= run_matcher_eval.run() | coverage()
        if what in {"all", "latency"}:
            metrics |= run_latency.run()
        if what in {"all", "extraction"}:
            metrics |= run_extraction_eval.run()
        if what in {"all", "tests"}:
            metrics |= run_test_counts.run()
    except (EvalError, OSError, KeyError) as error:
        logger.error("evals failed: %s", error)
        return 1
    merge_metrics(metrics)
    logger.info("wrote %d metrics", len(metrics))
    return 0
