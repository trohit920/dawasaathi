/**
 * @file Base typed error for the whole application.
 * Every thrown error is a subclass of DawaSaathiError carrying a stable machine code,
 * so callers branch on `code` and user-facing layers map codes to i18n messages.
 */

/** Options accepted by every DawaSaathi error. */
export interface DawaSaathiErrorOptions {
  /** Underlying error that caused this one, if any. */
  readonly cause?: unknown;
}

/**
 * Base class for all domain errors.
 * The `code` is a stable SCREAMING_SNAKE identifier safe to return to clients.
 */
export class DawaSaathiError extends Error {
  /** Stable machine-readable error code. */
  public readonly code: string;

  /**
   * Create an error with a stable code and a developer-facing message.
   * @param code - Stable machine-readable code.
   * @param message - Developer-facing description (never shown raw to users).
   * @param options - Optional cause.
   */
  public constructor(code: string, message: string, options: DawaSaathiErrorOptions = {}) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = new.target.name;
    this.code = code;
  }
}

/** Narrow an unknown caught value to a DawaSaathiError. */
export function isDawaSaathiError(value: unknown): value is DawaSaathiError {
  return value instanceof DawaSaathiError;
}
