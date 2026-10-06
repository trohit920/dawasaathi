/**
 * @file Structured logger factory (pino, stdout only, no transports).
 * Image payloads, base64 blobs and cookies are redacted by path so a log line can
 * never carry a user's photo; transports are avoided because they break in Next bundles.
 */
import pino, { type DestinationStream, type Logger } from "pino";

/** Paths whose values are always censored in log output. */
export const REDACT_PATHS: readonly string[] = [
  "req.headers.cookie",
  "req.headers.authorization",
  "*.image",
  "*.base64",
  "image",
  "base64",
];

/** Replacement written in place of redacted values. */
export const REDACTED_CENSOR = "[REDACTED]";

/** Default log level when a logger is created without an explicit level (no env variable is read). */
export const DEFAULT_LOG_LEVEL = "info";

/** Options for creating a logger. */
export interface LoggerOptions {
  /** Component name added to every line as `component`. */
  readonly component: string;
  /** Minimum level; defaults to DEFAULT_LOG_LEVEL. */
  readonly level?: string;
  /** Destination stream; defaults to stdout. Tests pass an in-memory stream. */
  readonly destination?: DestinationStream;
}

/** Create a component logger with mandatory redaction. */
export function createLogger(options: LoggerOptions): Logger {
  const level = options.level ?? DEFAULT_LOG_LEVEL;
  const config = {
    level,
    base: { component: options.component },
    redact: { paths: [...REDACT_PATHS], censor: REDACTED_CENSOR },
  };
  return options.destination === undefined ? pino(config) : pino(config, options.destination);
}
