/**
 * @file Data version and age (pure), per .dev/contracts/data-freshness.md. Prices and
 * Kendras come from a dated snapshot; past STALE_BANNER_DAYS the UI shows a dated
 * banner, and from DROP_PERCENT_DAYS on it shows no saving percentage or bars at all
 * (prices stay visible with their date). Age is whole elapsed days (UTC), so it does
 * not depend on the viewer's time zone.
 */
import { CatalogueError } from "../match/errors";

/** From this many days old, show "Prices are from <date>, <n> days ago. They may have changed." */
export const STALE_BANNER_DAYS = 45;
/** From this many days old, drop every saving percentage and bar (prices still shown, dated). */
export const DROP_PERCENT_DAYS = 120;

const MS_PER_DAY = 86_400_000;
/** A fetch time more than this far ahead of the clock is invalid (a wrong build clock or a bad meta file). */
export const MAX_FUTURE_MS = MS_PER_DAY;
const UTC_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/u;
const SNAPSHOT_ID = /^\d{8}T\d{6}Z$/u;

/** Which data produced a result: travels with results into the slip and report payloads. */
export interface DataVersion {
  readonly snapshotId: string;
  readonly fetchedAtUtc: string;
}

/** fresh below 45 days, stale from 45 to 119, expired from 120. */
export type Freshness = "fresh" | "stale" | "expired";

/** Milliseconds of a strict UTC ISO timestamp, or throw CatalogueError. */
function utcMillis(value: string): number {
  const ms = UTC_ISO.test(value) ? Date.parse(value) : Number.NaN;
  if (Number.isNaN(ms)) {
    throw new CatalogueError("DATA_META_INVALID", `not a UTC ISO timestamp: ${value}`);
  }
  return ms;
}

/** Read the data version from catalogue metadata (fields snapshot and fetched_at_utc); throws CatalogueError on bad meta. */
export function dataVersion(meta: unknown): DataVersion {
  if (typeof meta !== "object" || meta === null) {
    throw new CatalogueError("DATA_META_INVALID", "catalogue metadata is missing");
  }
  const { snapshot, fetched_at_utc: fetchedAtUtc } = meta as Record<string, unknown>;
  if (typeof snapshot !== "string" || !SNAPSHOT_ID.test(snapshot) || typeof fetchedAtUtc !== "string") {
    throw new CatalogueError("DATA_META_INVALID", "catalogue metadata lacks snapshot or fetched_at_utc");
  }
  utcMillis(fetchedAtUtc);
  return { snapshotId: snapshot, fetchedAtUtc };
}

/**
 * Age in whole days and the resulting freshness state. Up to a day ahead of the clock
 * counts as 0 days (clock skew); further ahead throws CatalogueError, which the UI
 * treats as expired (see freshnessOrExpired).
 */
export function freshness(fetchedAtUtc: string, now: Date): { readonly state: Freshness; readonly ageDays: number } {
  const fetchedMs = utcMillis(fetchedAtUtc);
  if (fetchedMs - now.getTime() > MAX_FUTURE_MS) {
    throw new CatalogueError("DATA_META_INVALID", `fetch time is in the future: ${fetchedAtUtc}`);
  }
  const ageDays = Math.max(0, Math.floor((now.getTime() - fetchedMs) / MS_PER_DAY));
  const state: Freshness = ageDays >= DROP_PERCENT_DAYS ? "expired" : ageDays >= STALE_BANNER_DAYS ? "stale" : "fresh";
  return { state, ageDays };
}

/** Freshness for display: invalid or future timestamps count as expired (no percentage), never as fresh. */
export function freshnessOrExpired(fetchedAtUtc: string, now: Date): { readonly state: Freshness; readonly ageDays: number | null } {
  try {
    return freshness(fetchedAtUtc, now);
  } catch (error) {
    if (error instanceof CatalogueError) return { state: "expired", ageDays: null };
    throw error;
  }
}

/** True when saving percentages and bars may be shown for data of this age. */
export function showsSavingPercent(state: Freshness): boolean {
  return state !== "expired";
}
