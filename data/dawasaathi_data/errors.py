"""Domain exceptions for the data pipeline.

Each failure class has its own exception so the CLI can report the stage that failed
without catching broad exception types.
"""

from __future__ import annotations


class DataPipelineError(Exception):
    """Base class for all data pipeline errors."""


class DataFetchError(DataPipelineError):
    """A request to the source API failed after retries or returned an unusable body."""


class SchemaDriftError(DataPipelineError):
    """The source returned fields or shapes the pipeline does not know."""


class ValidationFailedError(DataPipelineError):
    """Fetched rows violate a hard invariant (for example duplicate keys)."""


class SnapshotError(DataPipelineError):
    """A snapshot could not be written or read, or would contain forbidden data."""
