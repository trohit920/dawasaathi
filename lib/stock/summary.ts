/**
 * @file Stock summary for one (store, drug) pair (pure): the official entry, if any, and
 * community counts for the last STOCK_RECENT_DAYS. Community data is null below
 * STOCK_MIN_REPORTS reports in STOCK_REPORT_TTL_DAYS days. Summaries are labels only and
 * are never used to order Kendras.
 */
import type { OfficialStock } from "./official";
import { MS_PER_DAY, STOCK_RECENT_DAYS, type StockEntry } from "./store";

/** Reports (within the TTL) needed before community data is shown. */
export const STOCK_MIN_REPORTS = 1;

/** Community counts for one pair. */
export interface CommunityStock {
  readonly foundCount7d: number;
  readonly notFoundCount7d: number;
  readonly lastFoundUtc: string | null;
  readonly lastNotFoundUtc: string | null;
}

/** What GET /api/stock returns per pair. */
export interface StockSummary {
  readonly storeCode: string;
  readonly drugCode: number;
  readonly official: OfficialStock | null;
  readonly community: CommunityStock | null;
}

/** Latest time of entries with a flag, as ISO, or null. */
function lastOf(entries: readonly StockEntry[], found: boolean): string | null {
  const times = entries.filter((e) => e.found === found).map((e) => e.atMs);
  return times.length === 0 ? null : new Date(Math.max(...times)).toISOString();
}

/** Summarise one pair from live entries (already TTL-filtered) and the official entry. */
export function summarise(storeCode: string, drugCode: number, entries: readonly StockEntry[], official: OfficialStock | null, nowMs: number): StockSummary {
  const recent = entries.filter((e) => nowMs - e.atMs < STOCK_RECENT_DAYS * MS_PER_DAY);
  const community = entries.length < STOCK_MIN_REPORTS ? null : {
    foundCount7d: recent.filter((e) => e.found).length,
    notFoundCount7d: recent.filter((e) => !e.found).length,
    lastFoundUtc: lastOf(entries, true),
    lastNotFoundUtc: lastOf(entries, false),
  };
  return { storeCode, drugCode, official, community };
}
