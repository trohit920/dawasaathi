/**
 * @file Browser calls to the stock endpoints (I/O, contract stock-availability.md): read
 * summaries for the listed Kendras, and send one "they had it / they did not" report.
 * A read that fails gives no summaries, so rows fall back to "Stock not guaranteed".
 */
import { installIdHeaders } from "@/lib/client/install-id";
import type { StockSummary } from "@/lib/stock/summary";

/** Most stores and drugs one GET accepts (contract). */
export const MAX_STOCK_STORES = 10;
export const MAX_STOCK_DRUGS = 5;

/** Report outcome shown to the user. */
export type StockReportState = "thanks" | "already" | "busy" | "unavailable";

/** HTTP statuses of POST /api/stock-report. */
const STATUS = { accepted: 202, conflict: 409, rateLimited: 429 } as const;

/** Summaries for these stores and drugs (empty on any failure). */
export async function fetchStock(storeCodes: readonly string[], drugCodes: readonly number[]): Promise<readonly StockSummary[]> {
  if (storeCodes.length === 0 || drugCodes.length === 0) return [];
  const query = `store=${encodeURIComponent(storeCodes.slice(0, MAX_STOCK_STORES).join(","))}&drug=${drugCodes.slice(0, MAX_STOCK_DRUGS).join(",")}`;
  try {
    const response = await fetch(`/api/stock?${query}`);
    return response.ok ? ((await response.json()) as StockSummary[]) : [];
  } catch {
    return [];
  }
}

/** Screen state for a POST status (400 and 503 both read as "not available now"). */
export function stockReportState(status: number): StockReportState {
  if (status === STATUS.accepted) return "thanks";
  if (status === STATUS.conflict) return "already";
  if (status === STATUS.rateLimited) return "busy";
  return "unavailable";
}

/** Send one report; strict body (contract): storeCode, drugCode, found, dataVersion, locale. */
export async function postStockReport(body: { readonly storeCode: string; readonly drugCode: number; readonly found: boolean; readonly dataVersion: string; readonly locale: string }): Promise<StockReportState> {
  try {
    const response = await fetch("/api/stock-report", { method: "POST", headers: { "content-type": "application/json", ...installIdHeaders() }, body: JSON.stringify(body) });
    return stockReportState(response.status);
  } catch {
    return "unavailable";
  }
}
