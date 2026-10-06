"""Matcher-level evaluation on synthetic structured inputs through the CLI bridge.

Writes safe-match precision (with Wilson and Clopper-Pearson intervals), positive
recall and the negative false-match count with an exact upper bound.
"""

from __future__ import annotations

import json
import logging
from collections import Counter
from pathlib import Path

from dawasaathi_evals.config import CATALOGUE_PATH, SEED
from dawasaathi_evals.intervals import clopper_pearson, wilson
from dawasaathi_evals.matcher_bridge import MatcherBridge
from dawasaathi_evals.results import Metric, measured
from dawasaathi_evals.synthetic_structured import Case, build_cases, canonical

logger = logging.getLogger(__name__)

PRECISION_METHOD = (
    "share of returned products whose canonical composition equals the query "
    "(positives and negatives); exact Clopper-Pearson interval"
)
RECALL_METHOD = (
    "positives (reordered, g instead of mg, IP suffixes, reviewed eq.-to) that return "
    "their source product; Wilson interval"
)
FALSE_METHOD = (
    "returned non-identical products over single-attribute negatives (strength x2, release, "
    "dosage form, salt form, drop or add a component); ci95 is the exact Clopper-Pearson "
    "interval on the false-match rate"
)


def score(
    cases: list[Case], outputs: dict[str, dict[str, object]], by_code: dict[int, str]
) -> dict[str, int]:
    """Count returned, correct, positives recalled and false matches (pure)."""
    counts: Counter[str] = Counter()
    for case in cases:
        out = outputs[case.case_id]
        codes = out.get("drugCodes") if out.get("status") == "MATCH" else []
        returned = [int(c) for c in codes] if isinstance(codes, list) else []
        want = canonical(case.expected)
        correct = sum(1 for c in returned if by_code.get(c) == want)
        counts["returned"] += len(returned)
        counts["correct"] += correct
        counts["positives" if case.positive else "negatives"] += 1
        if case.positive and case.source_code in returned:
            counts["recalled"] += 1
        if not case.positive:
            counts["negative_false"] += len(returned) - correct
    return dict(counts)


def run(catalogue: Path = CATALOGUE_PATH) -> dict[str, Metric]:
    """Build cases, run them through the CLI and return metric records."""
    document = json.loads(catalogue.read_text(encoding="utf-8"))
    products = document["products"]
    by_code = {int(p["drugCode"]): canonical(p["composition"]) for p in products}
    cases = build_cases(products, SEED)
    with MatcherBridge(catalogue) as bridge:
        outputs = bridge.match_many((c.case_id, c.strip) for c in cases)
    c = score(cases, outputs, by_code)
    snapshot = document["snapshot"]
    dataset = (
        f"catalogue snapshot {snapshot}, synthetic structured inputs (not photos), seed {SEED}"
    )
    logger.info("matcher eval: %s", c)
    precision = clopper_pearson(c["correct"], c["returned"])
    recall = wilson(c["recalled"], c["positives"])
    false_rate = clopper_pearson(c["negative_false"], c["negatives"])
    return {
        "synthetic_safe_match_precision": measured(
            c["correct"] / c["returned"], c["returned"], PRECISION_METHOD, dataset, precision
        ),
        "synthetic_positive_recall": measured(
            c["recalled"] / c["positives"], c["positives"], RECALL_METHOD, dataset, recall
        ),
        "synthetic_negative_false_matches": measured(
            c["negative_false"], c["negatives"], FALSE_METHOD, dataset, false_rate
        ),
    }
