"""Size gate for Python sources: files <= 500 lines, functions <= 50 lines.

Walks the Python packages with the AST, reports every violation with its location and
exits non-zero if any exists. TypeScript sizes are enforced by ESLint instead.
"""

from __future__ import annotations

import ast
import logging
import sys
from dataclasses import dataclass
from pathlib import Path

MAX_FILE_LINES = 500
MAX_FUNCTION_LINES = 50
ROOT = Path(__file__).resolve().parent.parent
SCAN_DIRS = ("data", "evals", "scripts", "media/scripts", "media/pymedia", "media/tests")
SKIP_PARTS = frozenset({".venv", "node_modules", "snapshots", "__pycache__", "build"})

logger = logging.getLogger("check_sizes")


@dataclass(frozen=True)
class Violation:
    """One size-limit violation."""

    path: Path
    line: int
    kind: str
    size: int
    limit: int


def function_length(node: ast.FunctionDef | ast.AsyncFunctionDef) -> int:
    """Return the number of source lines spanned by a function, decorators excluded."""
    end = node.end_lineno if node.end_lineno is not None else node.lineno
    return end - node.lineno + 1


def violations_in_source(path: Path, source: str) -> list[Violation]:
    """Return all size violations for one Python source text."""
    found: list[Violation] = []
    line_count = len(source.splitlines())
    if line_count > MAX_FILE_LINES:
        found.append(Violation(path, 1, "file", line_count, MAX_FILE_LINES))
    for node in ast.walk(ast.parse(source, filename=str(path))):
        if isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef):
            length = function_length(node)
            if length > MAX_FUNCTION_LINES:
                found.append(
                    Violation(
                        path, node.lineno, f"function {node.name}", length, MAX_FUNCTION_LINES
                    )
                )
    return found


def iter_python_files(root: Path) -> list[Path]:
    """List Python files under the scanned directories, skipping vendored paths."""
    files: list[Path] = []
    for directory in SCAN_DIRS:
        base = root / directory
        if base.is_dir():
            files.extend(p for p in base.rglob("*.py") if not SKIP_PARTS & set(p.parts))
    return sorted(files)


def main() -> int:
    """Scan the repository and return a process exit code."""
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s %(message)s")
    all_violations: list[Violation] = []
    files = iter_python_files(ROOT)
    for path in files:
        all_violations.extend(violations_in_source(path, path.read_text(encoding="utf-8")))
    for violation in all_violations:
        logger.error(
            "%s:%d %s has %d lines (limit %d)",
            violation.path.relative_to(ROOT),
            violation.line,
            violation.kind,
            violation.size,
            violation.limit,
        )
    logger.info("scanned %d files, %d violations", len(files), len(all_violations))
    return 1 if all_violations else 0


if __name__ == "__main__":
    sys.exit(main())
