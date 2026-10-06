"""Extraction evaluation on real photos (pending until photos and a key exist).

Without an API key or the private photo set every metric is written as pending with
its reason; nothing is estimated.
"""

from __future__ import annotations

import os

from dawasaathi_evals.config import MANIFEST_PATH
from dawasaathi_evals.results import Metric, pending

PENDING_METRICS = {
    "extraction_field_accuracy": (
        "per-field exact accuracy of model readings against hand labels on the sealed test split"
    ),
    "real_photo_safe_match_precision": (
        "share of returned products identical to the labelled composition, with a 95% interval"
    ),
    "photo_abstention_rate": (
        "share of real photos where the system abstains (unreadable, invalid, no safe match)"
    ),
    "user_correction_rate": "share of confirmations where the user edited the reading",
    "scan_latency_p95": "95th percentile end-to-end /api/scan latency",
    "cost_per_scan_usd": "mean API cost per scan from recorded token usage",
    "model_comparison": (
        "field accuracy for Haiku 4.5, Sonnet 5.5 and Opus 5.5 on the same photos (Batch API)"
    ),
}


def reason() -> str:
    """Why the extraction metrics cannot be measured now."""
    missing = []
    if not os.environ.get("ANTHROPIC_API_KEY"):
        missing.append("no ANTHROPIC_API_KEY")
    if not MANIFEST_PATH.exists():
        missing.append("no consented real-photo set in evals/real/")
    return ", ".join(missing) if missing else "live run not executed in this pass"


def run() -> dict[str, Metric]:
    """Pending records for every real-photo and API metric."""
    why = reason()
    return {
        key: pending(why, method, "real strip photos (sealed test split)")
        for key, method in PENDING_METRICS.items()
    }
