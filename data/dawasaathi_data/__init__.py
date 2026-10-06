"""DawaSaathi data pipeline: fetch, validate, snapshot and diff the official Jan Aushadhi lists.

All network I/O lives in http_client and the fetch modules; validation, PII removal,
PIN indexing and diffing are pure functions.
"""
