/**
 * @file Typed errors for the extraction layer and the scan guards.
 * Codes are stable and safe to return to clients; messages are for logs only.
 */
import { DawaSaathiError } from "../errors";

/** Upstream model call failed (codes: UPSTREAM_RATE_LIMITED, UPSTREAM_TIMEOUT, UPSTREAM_UNREACHABLE, UPSTREAM_AUTH, UPSTREAM_ERROR). */
export class ExtractionError extends DawaSaathiError {}

/** Re-exported for callers above the guard layer. */
export { GuardUnavailableError } from "../guard/errors";

/** Server configuration is invalid for the current environment. */
export class ConfigError extends DawaSaathiError {}
