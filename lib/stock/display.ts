/**
 * @file The stock line for a Kendra row (pure, contract section 3). Official data always
 * wins and carries its source and date; otherwise reports from the last 7 days decide;
 * with nothing to say it is "unknown" (the standing "Stock not guaranteed" text). Every
 * tone except "unknown" is followed by "Check before you travel" (followKey).
 */
import { formatIstDate } from "../time/ist";
import { MS_PER_DAY, STOCK_RECENT_DAYS } from "./store";
import type { StockSummary } from "./summary";

/** Tone of the line. */
export type StockTone = "official-in" | "official-out" | "community-found" | "community-not-found" | "mixed" | "unknown";

/** The line: a message key with its parameters, plus the line that always follows. */
export interface StockLine {
  readonly tone: StockTone;
  readonly messageKey: string;
  readonly params: Readonly<Record<string, string | number>>;
  readonly followKey: "stock.check" | null;
}

/** Whole days since an ISO time (0 for today). */
function daysAgo(iso: string, nowMs: number): number {
  return Math.max(0, Math.floor((nowMs - Date.parse(iso)) / MS_PER_DAY));
}

/** Line for one summary; `tag` is the BCP-47 tag used for the IST date. */
export function stockLine(summary: StockSummary | null, now: Date, tag = "en-IN"): StockLine {
  const nowMs = now.getTime();
  const official = summary?.official ?? null;
  if (official !== null) {
    return { tone: official.inStock ? "official-in" : "official-out", messageKey: official.inStock ? "stock.official.in" : "stock.official.out", params: { date: formatIstDate(official.asOfUtc, tag) }, followKey: "stock.check" };
  }
  const c = summary?.community ?? null;
  if (c === null || (c.foundCount7d === 0 && c.notFoundCount7d === 0)) return { tone: "unknown", messageKey: "stock.unknown", params: {}, followKey: null };
  if (c.foundCount7d > 0 && c.notFoundCount7d > 0) return { tone: "mixed", messageKey: "stock.mixed", params: { found: c.foundCount7d, notFound: c.notFoundCount7d, days: STOCK_RECENT_DAYS }, followKey: "stock.check" };
  if (c.foundCount7d > 0) return { tone: "community-found", messageKey: c.foundCount7d === 1 ? "stock.community.foundOne" : "stock.community.found", params: { n: c.foundCount7d, days: STOCK_RECENT_DAYS }, followKey: "stock.check" };
  const days = c.lastNotFoundUtc === null ? 0 : daysAgo(c.lastNotFoundUtc, nowMs);
  return { tone: "community-not-found", messageKey: days === 0 ? "stock.community.notFoundToday" : days === 1 ? "stock.community.notFoundYesterday" : "stock.community.notFound", params: { days }, followKey: "stock.check" };
}
