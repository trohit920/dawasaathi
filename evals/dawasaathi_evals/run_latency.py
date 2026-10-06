"""Local matcher latency: p50 and p95 round-trip over 10,000 queries through the CLI.

Includes the JSONL pipe; this is local code on the stated machine, not scan latency.
"""

from __future__ import annotations

import json
import logging
import random
from pathlib import Path

from dawasaathi_evals.config import CATALOGUE_PATH, LATENCY_QUERIES, SEED
from dawasaathi_evals.matcher_bridge import MatcherBridge
from dawasaathi_evals.metrics import percentile
from dawasaathi_evals.results import Metric, measured
from dawasaathi_evals.synthetic_structured import build_cases

logger = logging.getLogger(__name__)
MS_PER_S = 1000.0
P50 = 50.0
P95 = 95.0


def run(catalogue: Path = CATALOGUE_PATH, queries: int = LATENCY_QUERIES) -> dict[str, Metric]:
    """Time `queries` seeded queries and return p50 and p95 in milliseconds."""
    document = json.loads(catalogue.read_text(encoding="utf-8"))
    cases = build_cases(document["products"], SEED)
    rng = random.Random(SEED)  # noqa: S311 (reproducible sampling)
    sample = [rng.choice(cases) for _ in range(queries)]
    timings: list[float] = []
    with MatcherBridge(catalogue) as bridge:
        for i, case in enumerate(sample):
            _, elapsed = bridge.match(f"lat:{i}", case.strip)
            timings.append(elapsed * MS_PER_S)
    dataset = f"{queries} seeded synthetic queries, catalogue snapshot {document['snapshot']}"
    method = "round-trip through scripts/matcher-cli.ts (JSONL pipe included), local code only"
    p50, p95 = percentile(timings, P50), percentile(timings, P95)
    logger.info("latency p50=%.3f ms p95=%.3f ms", p50 or 0.0, p95 or 0.0)
    return {
        "matcher_latency_p50_ms": measured(round(p50 or 0.0, 3), queries, method, dataset),
        "matcher_latency_p95_ms": measured(round(p95 or 0.0, 3), queries, method, dataset),
    }
