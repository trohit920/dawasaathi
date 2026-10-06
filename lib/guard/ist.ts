/**
 * @file India Standard Time helpers (UTC+05:30, no DST) for daily buckets.
 */
const IST_OFFSET_MS = 19_800_000; // +05:30
const DATE_LENGTH = 10;

/** IST calendar date (YYYY-MM-DD) for an epoch-millisecond instant. */
export function istDate(epochMs: number): string {
  return new Date(epochMs + IST_OFFSET_MS).toISOString().slice(0, DATE_LENGTH);
}
