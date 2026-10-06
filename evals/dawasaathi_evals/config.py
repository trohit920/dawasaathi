"""Static configuration for the evals harness.

Seed, file paths and the model price table (shared with the TypeScript cost model via
lib/extract/prices.json) live here so the runners contain no literals.
"""

from __future__ import annotations

import json
import platform
from pathlib import Path
from typing import Final

SEED: Final = 42
REPO_ROOT: Final = Path(__file__).resolve().parents[2]
CATALOGUE_PATH: Final = REPO_ROOT / "public" / "data" / "catalogue.json"
RESULTS_PATH: Final = REPO_ROOT / "evals" / "results.json"
REAL_DIR: Final = REPO_ROOT / "evals" / "real"
MANIFEST_PATH: Final = REAL_DIR / "manifest.json"
SEAL_PATH: Final = REPO_ROOT / "evals" / "test_seal.json"
VOCAB_DIR: Final = REPO_ROOT / "lib" / "match" / "vocab"
PRICES_PATH: Final = REPO_ROOT / "lib" / "extract" / "prices.json"
CLI_COMMAND: Final = ("npx", "tsx", "scripts/matcher-cli.ts")

LATENCY_QUERIES: Final = 10_000
CONFIDENCE: Final = 0.95
TEST_FRACTION: Final = 0.5


def load_prices() -> dict[str, dict[str, float]]:
    """Per-million-token USD prices by model from the shared table."""
    data = json.loads(PRICES_PATH.read_text(encoding="utf-8"))
    table: dict[str, dict[str, float]] = data["per_million_tokens"]
    return table


def machine_description() -> str:
    """Generic description of the machine (no hostname)."""
    system = f"{platform.system().lower()} {platform.machine()}"
    return f"local development machine ({system}, Python {platform.python_version()})"
