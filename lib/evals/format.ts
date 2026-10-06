/**
 * @file Display formatting for evals metrics (pure). Every rate (a proportion in 0..1)
 * is shown one way, as a percentage with two decimals; counts are integers with Indian
 * digit grouping; latencies carry "ms" and costs "USD".
 */

/** Kind of a metric, derived from its key. */
export type MetricKind = "rate" | "count" | "latency_ms" | "usd";

const RATE_SUFFIXES = ["_rate", "_precision", "_recall", "_coverage", "_accuracy"] as const;
const PERCENT = 100;
const RATE_DECIMALS = 2;
const USD_DECIMALS = 4;
const GROUPING_LOCALE = "en-IN";

/** Kind of a metric key. */
export function metricKind(key: string): MetricKind {
  if (RATE_SUFFIXES.some((s) => key.endsWith(s))) return "rate";
  if (key.endsWith("_ms")) return "latency_ms";
  if (key.endsWith("_usd")) return "usd";
  return "count";
}

/** Integer with Indian digit grouping. */
export function formatCount(value: number): string {
  return Math.round(value).toLocaleString(GROUPING_LOCALE);
}

/** One value in its kind's format. */
export function formatMetricValue(key: string, value: number): string {
  switch (metricKind(key)) {
    case "rate":
      return `${(value * PERCENT).toFixed(RATE_DECIMALS)}%`;
    case "latency_ms":
      return `${String(value)} ms`;
    case "usd":
      return `${value.toFixed(USD_DECIMALS)} USD`;
    case "count":
      return formatCount(value);
  }
}

/** 95% interval in the same format as the value, for rates and false-match counts' rates. */
export function formatInterval(key: string, ci: readonly [number, number]): string {
  const fmt = (v: number): string => `${(v * PERCENT).toFixed(RATE_DECIMALS)}%`;
  return metricKind(key) === "rate" || metricKind(key) === "count" ? `${fmt(ci[0])} to ${fmt(ci[1])}` : `${String(ci[0])} to ${String(ci[1])}`;
}
