"""Tests for the Python size gate.

Builds sources in memory so the gate is exercised without touching the filesystem.
"""

from pathlib import Path

import pytest

from scripts.check_sizes import MAX_FILE_LINES, MAX_FUNCTION_LINES, violations_in_source

PROBE = Path("probe.py")


def _function_source(body_lines: int) -> str:
    body = "\n".join(f"    x{i} = {i}" for i in range(body_lines))
    return f"def probe():\n{body}\n"


@pytest.mark.parametrize(
    ("body_lines", "expected"),
    [(MAX_FUNCTION_LINES - 1, 0), (MAX_FUNCTION_LINES, 1), (MAX_FUNCTION_LINES + 5, 1)],
)
def test_function_limit(body_lines: int, expected: int) -> None:
    found = violations_in_source(PROBE, _function_source(body_lines))
    assert len(found) == expected


@pytest.mark.parametrize(("line_count", "expected"), [(MAX_FILE_LINES, 0), (MAX_FILE_LINES + 1, 1)])
def test_file_limit(line_count: int, expected: int) -> None:
    source = "\n".join(f"x{i} = {i}" for i in range(line_count)) + "\n"
    found = violations_in_source(PROBE, source)
    assert len(found) == expected
    if expected:
        assert found[0].kind == "file"
