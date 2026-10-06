/**
 * @file Owner view of community stock reports (pure): one row per (store, drug) with
 * counts, for `npm run stock:list`.
 */
import { formatIst } from "../time/ist";
import type { StockKeyEntries } from "./store";

const COLUMN_GAP = "  ";

/** Pairs with at least one report at or after sinceMs (all when null). */
export function stockRowsSince(pairs: readonly StockKeyEntries[], sinceMs: number | null): StockKeyEntries[] {
  return pairs.map((p) => ({ ...p, entries: p.entries.filter((e) => sinceMs === null || e.atMs >= sinceMs) })).filter((p) => p.entries.length > 0).sort((a, b) => (a.storeCode === b.storeCode ? a.drugCode - b.drugCode : a.storeCode < b.storeCode ? -1 : 1));
}

/** Plain-text table: store, drug, found, not found, latest report (IST). */
export function formatStockTable(pairs: readonly StockKeyEntries[]): string {
  if (pairs.length === 0) return "No stock reports.\n";
  const head = ["storeCode", "drugCode", "found", "notFound", "latest (IST)"];
  const rows = [head, ...pairs.map((p) => [p.storeCode, String(p.drugCode), String(p.entries.filter((e) => e.found).length), String(p.entries.filter((e) => !e.found).length), formatIst(new Date(Math.max(...p.entries.map((e) => e.atMs))).toISOString())])];
  const widths = head.map((_, i) => Math.max(...rows.map((r) => (r[i] ?? "").length)));
  return `${rows.map((r) => r.map((c, i) => c.padEnd(widths[i] ?? 0)).join(COLUMN_GAP).trimEnd()).join("\n")}\n`;
}
