/**
 * @file Server-only reads of build artefacts (I/O): catalogue build report, Kendra
 * index metadata and evals/results.json. Missing files give safe defaults so the app
 * still builds without a snapshot.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** Provenance and counts shown in the footer and on About. */
export interface DataMeta {
  readonly catalogueFetchedUtc: string | null;
  readonly kendraFetchedUtc: string | null;
  readonly parsedProducts: number | null;
  readonly medicines: number | null;
  /** Kendras with a verified map position (ranked by distance). */
  readonly kendraCount: number | null;
  /** Kendras whose map position looks wrong (listed by PIN, never ranked). */
  readonly unverifiedKendraCount: number | null;
}

/** Parse a JSON file or return null. */
function readJson(path: string): unknown {
  try {
    return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as unknown) : null;
  } catch {
    return null;
  }
}

/** Read a nested field as a string or number. */
function field(value: unknown, ...path: string[]): unknown {
  return path.reduce<unknown>((acc, key) => (typeof acc === "object" && acc !== null ? (acc as Record<string, unknown>)[key] : undefined), value);
}

/** Data provenance from public/data. */
export function dataMeta(root: string = process.cwd()): DataMeta {
  const report = readJson(join(root, "public/data/build-report.json"));
  const kendras = readJson(join(root, "public/data/kendras/index.json"));
  const str = (v: unknown): string | null => (typeof v === "string" && v !== "fixture" && !v.startsWith("1970") ? v : null);
  const num = (v: unknown): number | null => (typeof v === "number" ? v : null);
  return {
    catalogueFetchedUtc: str(field(report, "fetched_at_utc")),
    kendraFetchedUtc: str(field(kendras, "fetched_at_utc")),
    parsedProducts: num(field(report, "counts", "parsed")),
    medicines: num(field(report, "counts", "medicines")),
    kendraCount: num(field(kendras, "count")),
    unverifiedKendraCount: num(field(kendras, "unverified_count")),
  };
}

/** One metric as written by the eval scripts. */
export interface Metric {
  readonly key: string;
  readonly status: string;
  readonly value: number | null;
  readonly n: number | null;
  readonly method: string;
  readonly dataset: string;
  /** 95% interval, when the eval computed one. */
  readonly ci95: readonly [number, number] | null;
}

/** A [low, high] pair of numbers, or null. */
function interval(value: unknown): readonly [number, number] | null {
  if (!Array.isArray(value)) return null;
  const [low, high, ...rest] = value as unknown[];
  return typeof low === "number" && typeof high === "number" && rest.length === 0 ? [low, high] : null;
}

/** Metrics from evals/results.json (empty when absent). */
export function evalMetrics(root: string = process.cwd()): Metric[] {
  const metrics = field(readJson(join(root, "evals/results.json")), "metrics");
  if (typeof metrics !== "object" || metrics === null) {
    return [];
  }
  return Object.entries(metrics as Record<string, Record<string, unknown>>).map(([key, m]) => ({
    key,
    status: typeof m.status === "string" ? m.status : "pending",
    value: typeof m.value === "number" ? m.value : null,
    n: typeof m.n === "number" ? m.n : null,
    method: typeof m.method === "string" ? m.method : "",
    dataset: typeof m.dataset === "string" ? m.dataset : "",
    ci95: interval(m.ci95),
  }));
}
