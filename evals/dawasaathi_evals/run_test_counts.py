"""Unit test counts (I/O adapter).

Runs the default vitest suite with the JSON reporter and collects the pytest suite, so
published test counts are measured, not typed in.
"""

from __future__ import annotations

import json
import re
import subprocess
import tempfile
from pathlib import Path

from dawasaathi_evals.config import REPO_ROOT
from dawasaathi_evals.errors import EvalError
from dawasaathi_evals.results import Metric, measured

PYTEST_TOTAL = re.compile(r"(\d+) tests? collected")


def vitest_counts() -> tuple[int, int]:
    """(total, passed) from a vitest JSON report."""
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp) / "vitest.json"
        subprocess.run(  # noqa: S603 (fixed command)
            ["npx", "vitest", "run", "--reporter=json", f"--outputFile={out}"],  # noqa: S607
            cwd=REPO_ROOT,
            check=False,
            capture_output=True,
            text=True,
        )
        if not out.exists():
            msg = "vitest produced no JSON report"
            raise EvalError(msg)
        report = json.loads(out.read_text(encoding="utf-8"))
    return int(report["numTotalTests"]), int(report["numPassedTests"])


def pytest_count() -> int:
    """Number of collected pytest tests."""
    done = subprocess.run(  # noqa: S603 (fixed command)
        [str(REPO_ROOT / ".venv" / "bin" / "pytest"), "--collect-only", "-q"],
        cwd=REPO_ROOT,
        check=False,
        capture_output=True,
        text=True,
    )
    found = PYTEST_TOTAL.search(done.stdout)
    if found is None:
        msg = "could not read the pytest collection count"
        raise EvalError(msg)
    return int(found.group(1))


def run() -> dict[str, Metric]:
    """Measured test counts."""
    total, passed = vitest_counts()
    py = pytest_count()
    return {
        "unit_tests_typescript": measured(
            total, total, f"vitest default suite, {passed} passed", "lib, components, mcp"
        ),
        "unit_tests_python": measured(py, py, "pytest collected tests", "data, evals, scripts"),
    }
