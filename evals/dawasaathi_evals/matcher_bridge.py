"""Long-lived bridge to the TypeScript matcher CLI over JSONL (I/O adapter).

One `tsx scripts/matcher-cli.ts` subprocess serves every query; the matcher exists only in
TypeScript, so Python never re-implements matching.
"""

from __future__ import annotations

import json
import subprocess
import time
from collections.abc import Iterable
from pathlib import Path
from types import TracebackType
from typing import Self

from dawasaathi_evals.config import CATALOGUE_PATH, CLI_COMMAND, REPO_ROOT
from dawasaathi_evals.errors import BridgeError


class MatcherBridge:
    """JSONL client for scripts/matcher-cli.ts."""

    def __init__(self, catalogue: Path = CATALOGUE_PATH) -> None:
        """Start the CLI subprocess for a catalogue file."""
        self._process = subprocess.Popen(  # noqa: S603 (fixed command, no shell)
            [*CLI_COMMAND, str(catalogue)],
            cwd=REPO_ROOT,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            text=True,
            encoding="utf-8",
        )

    def __enter__(self) -> Self:
        """Context manager entry."""
        return self

    def __exit__(
        self,
        exc_type: type[BaseException] | None,
        exc: BaseException | None,
        tb: TracebackType | None,
    ) -> None:
        """Close the subprocess."""
        self.close()

    def match(self, case_id: str, extraction: dict[str, object]) -> tuple[dict[str, object], float]:
        """Match one extraction; returns the CLI output line and round-trip seconds."""
        if self._process.stdin is None or self._process.stdout is None:
            msg = "matcher CLI pipes are closed"
            raise BridgeError(msg)
        started = time.perf_counter()
        self._process.stdin.write(json.dumps({"id": case_id, "extraction": extraction}) + "\n")
        self._process.stdin.flush()
        line = self._process.stdout.readline()
        elapsed = time.perf_counter() - started
        if not line:
            msg = "matcher CLI exited"
            raise BridgeError(msg)
        out: dict[str, object] = json.loads(line)
        if out.get("id") != case_id:
            msg = f"out-of-order reply for {case_id}"
            raise BridgeError(msg)
        return out, elapsed

    def match_many(
        self, cases: Iterable[tuple[str, dict[str, object]]]
    ) -> dict[str, dict[str, object]]:
        """Match many cases sequentially."""
        return {case_id: self.match(case_id, extraction)[0] for case_id, extraction in cases}

    def close(self) -> None:
        """Close stdin and wait for the subprocess."""
        if self._process.stdin is not None:
            self._process.stdin.close()
        self._process.wait()
