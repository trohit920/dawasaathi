/**
 * @file Health report for GET /api/health (pure over its inputs). It states what the
 * app can do right now without calling any paid service: data version and age, whether
 * photo reading is on (and if not, why), whether reports are kept, and the build id.
 * "down" (HTTP 503) only when the catalogue is missing; anything that still lets people
 * use the app is "degraded" (HTTP 200), so uptime checks page on outages and alert rules
 * read the fields for the rest (docs/runbook.md).
 */
import { localDemoState } from "../config/local-demo";
import { type DataVersion, dataVersion, type Freshness, freshness } from "../data/freshness";

/** Why photo reading is off, or "enabled". */
export type ScanState = "enabled" | "disabled:kill-switch" | "disabled:no-key" | "disabled:no-shared-store";

/** The health document. */
export interface HealthReport {
  readonly status: "ok" | "degraded" | "down";
  readonly buildId: string;
  readonly data: (DataVersion & { readonly ageDays: number; readonly freshness: Freshness }) | null;
  readonly scan: ScanState;
  /** "memory-local-demo": reports kept in memory for loopback requests only (LOCAL_DEMO). */
  readonly reports: "enabled" | "disabled" | "memory-local-demo";
}

/** Inputs gathered by the route. */
export interface HealthInputs {
  readonly env: Readonly<Record<string, string | undefined>>;
  /** Parsed build-report.json (snapshot, fetched_at_utc), or null when missing or unreadable. */
  readonly catalogueMeta: unknown;
  readonly now: Date;
}

/** HTTP status for a report. */
export const HEALTH_HTTP = { ok: 200, degraded: 200, down: 503 } as const;

/** True for a set, non-empty value. */
function isSet(value: string | undefined): boolean {
  return (value ?? "") !== "";
}

/** Photo reading state from the environment (mirrors lib/scan/deps.ts). */
function scanState(env: HealthInputs["env"]): ScanState {
  if (["1", "true"].includes((env.SCAN_DISABLED ?? "").trim().toLowerCase())) return "disabled:kill-switch";
  if ((env.ANTHROPIC_API_KEY ?? "") === "") return "disabled:no-key";
  const shared = isSet(env.UPSTASH_REDIS_REST_URL) && isSet(env.UPSTASH_REDIS_REST_TOKEN);
  return env.NODE_ENV === "production" && !shared ? "disabled:no-shared-store" : "enabled";
}

/** Data version and age, or null when the meta is missing or invalid. */
function dataState(meta: unknown, now: Date): HealthReport["data"] {
  if (meta === null) return null;
  try {
    const version = dataVersion(meta);
    const age = freshness(version.fetchedAtUtc, now);
    return { ...version, ageDays: age.ageDays, freshness: age.state };
  } catch {
    return null;
  }
}

/** Build the health report. */
export function healthReport(inputs: HealthInputs): HealthReport {
  const { env } = inputs;
  const data = dataState(inputs.catalogueMeta, inputs.now);
  const scan = scanState(env);
  const shared = isSet(env.UPSTASH_REDIS_REST_URL) && isSet(env.UPSTASH_REDIS_REST_TOKEN);
  const reports = env.NODE_ENV === "production" && !shared ? (localDemoState(env) === "on" ? "memory-local-demo" : "disabled") : "enabled";
  const status = data === null ? "down" : scan === "enabled" && reports === "enabled" && data.freshness === "fresh" ? "ok" : "degraded";
  return { status, buildId: buildIdOf(env), data, scan, reports };
}

/** Build id: the commit on Vercel, else NEXT_PUBLIC_BUILD_ID, else "local". */
export function buildIdOf(env: HealthInputs["env"]): string {
  const sha = env.VERCEL_GIT_COMMIT_SHA ?? env.NEXT_PUBLIC_BUILD_ID ?? "";
  const SHORT_SHA = 12;
  return sha === "" ? "local" : sha.slice(0, SHORT_SHA);
}
