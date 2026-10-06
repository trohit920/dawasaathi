/**
 * @file Scan tracing with mandatory redaction.
 * A ScanTrace never carries an image: redactTrace replaces image-like values with an
 * object holding only redacted, bytes and mime, and blanks any long base64 run or data: URI. LangfuseSink is
 * enabled only when LANGFUSE_PUBLIC_KEY and LANGFUSE_SECRET_KEY are set.
 */

/** Trace of one scan (composition text, tokens, latency; never pixels). */
export interface ScanTrace {
  readonly name: string;
  readonly model: string;
  readonly promptVersion: string;
  readonly input: unknown;
  readonly output: unknown;
  readonly usage: { readonly inputTokens: number; readonly outputTokens: number };
  readonly latencyMs: number;
  readonly status: string;
}

/** Destination for traces. */
export interface TraceSink {
  record(trace: ScanTrace): void;
}

/** Sink that drops everything (default). */
export class NoopSink implements TraceSink {
  /** Discard the trace. */
  public record(): void {
    // Intentionally discards traces when no tracing backend is configured.
  }
}

/** Sink that keeps redacted traces in memory (tests). */
export class MemorySink implements TraceSink {
  public readonly traces: ScanTrace[] = [];

  /** Store the trace. */
  public record(trace: ScanTrace): void {
    this.traces.push(trace);
  }
}

/** Decoded bytes per base64 character (3 bytes per 4 characters). */
const BASE64_BYTES_PER_CHAR = 0.75;
const IMAGE_KEYS = new Set(["image", "base64", "data", "bytes", "photo"]);
const BASE64_RUN = /[A-Za-z0-9+/=_-]{101,}/gu;
const DATA_URI = /data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]*/giu;
/** Replacement for long base64-like runs inside strings. */
export const REDACTED_RUN = "[redacted]";

/** Blank data: URIs and long base64-like runs inside a string. */
function redactString(value: string): string {
  return value.replace(DATA_URI, REDACTED_RUN).replace(BASE64_RUN, REDACTED_RUN);
}

/** Replace an image payload by its size and media type only. */
function redactImageValue(value: unknown, mime: unknown): unknown {
  const bytes = typeof value === "string" ? Math.floor(value.length * BASE64_BYTES_PER_CHAR) : value instanceof Uint8Array ? value.length : null;
  return { redacted: true, bytes, mime: typeof mime === "string" ? mime : null };
}

/** Deep-redact any value; pure. */
export function redactValue(value: unknown, key: string | null = null, parent: Record<string, unknown> | null = null): unknown {
  if (key !== null && IMAGE_KEYS.has(key) && (typeof value === "string" || value instanceof Uint8Array)) {
    return redactImageValue(value, parent?.mediaType ?? parent?.media_type ?? parent?.mime);
  }
  if (typeof value === "string") {
    return redactString(value);
  }
  if (value instanceof Uint8Array) {
    return redactImageValue(value, null);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item));
  }
  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    return Object.fromEntries(Object.entries(record).map(([k, v]) => [k, redactValue(v, k, record)]));
  }
  return value;
}

/** Redact a whole trace. */
export function redactTrace(trace: ScanTrace): ScanTrace {
  return { ...trace, input: redactValue(trace.input), output: redactValue(trace.output) };
}

/** Wrap a sink so every trace is redacted before it leaves the process. */
export function redactingSink(inner: TraceSink): TraceSink {
  return { record: (trace) => { inner.record(redactTrace(trace)); } };
}
