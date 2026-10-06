/**
 * @file Tool compare_price: per-unit Jan Aushadhi price versus a printed MRP, in exact
 * paise. No percentage when either price is missing or units are not comparable.
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { comparePrices, formatRupees } from "../../../lib/match/pricing";
import { rational } from "../../../lib/match/rational";
import type { ServerData } from "../data";
import { footer, provenance, READ_ONLY } from "./common";

/** Comparison result for tools. */
export interface PriceSummary {
  readonly drugCode: number;
  readonly genericPack: string | null;
  readonly genericPerUnit: string | null;
  readonly brandedPerUnit: string | null;
  readonly savings: string;
  readonly savingsPercent: number | null;
}

/** Compare a catalogue product with a printed MRP; null when the drug code is unknown. */
export function comparePrice(data: ServerData, args: { drugCode: number; printed_mrp_inr: string | null; mrp_applies_to: "pack" | "unit" | "unknown"; pack_count?: number | null | undefined; pack_volume_ml?: string | null | undefined }): PriceSummary | null {
  const product = [...data.catalogue.index.byKey.values()].flat().find((p) => p.row.drugCode === args.drugCode);
  if (product === undefined) {
    return null;
  }
  const c = comparePrices(product.row, { mrpInr: args.printed_mrp_inr, appliesTo: args.mrp_applies_to, packCount: args.pack_count ?? null, packVolumeMl: args.pack_volume_ml ?? null });
  return {
    drugCode: args.drugCode,
    genericPack: c.genericPackPaise === null ? null : formatRupees(rational(c.genericPackPaise)),
    genericPerUnit: c.genericPerUnit === null ? null : `${formatRupees(c.genericPerUnit.price)} per ${c.genericPerUnit.unit}`,
    brandedPerUnit: c.brandedPerUnit === null ? null : `${formatRupees(c.brandedPerUnit.price)} per ${c.brandedPerUnit.unit}`,
    savings: c.savings.kind,
    savingsPercent: c.savings.kind === "percent" ? c.savings.percent : null,
  };
}

/** Shown with every answer: the tool does not check identity. */
export const PRICE_ONLY_NOTE = "Price comparison only: this does not check that the products are identical. Use a drug code returned by match_composition as an exact match.";

/** Register the tool. */
export function registerComparePrice(server: McpServer, data: ServerData): void {
  server.registerTool("compare_price", {
    title: "Compare a Jan Aushadhi price with a printed MRP",
    description: "Per-unit prices for a Jan Aushadhi drug code against the MRP printed on a branded pack. A saving percentage is given only when both prices exist, the units are comparable, and the generic is cheaper. This tool compares prices only: it does NOT check that the branded pack and the drug code have the same composition. Call match_composition first and use only a drug code it returned as an exact match.",
    inputSchema: { drugCode: z.number().int(), printed_mrp_inr: z.string().nullable(), mrp_applies_to: z.enum(["pack", "unit", "unknown"]), pack_count: z.number().int().nullable().optional(), pack_volume_ml: z.string().nullable().optional() },
    outputSchema: { found: z.boolean(), comparison: z.object({ drugCode: z.number(), genericPack: z.string().nullable(), genericPerUnit: z.string().nullable(), brandedPerUnit: z.string().nullable(), savings: z.string(), savingsPercent: z.number().nullable() }).nullable(), safety: z.string(), attribution: z.string(), fetchedAtUtc: z.string() },
    annotations: READ_ONLY,
  }, (args) => {
    const comparison = comparePrice(data, args);
    const p = provenance(data);
    const text = comparison === null ? `Unknown drug code ${String(args.drugCode)}.` : `Generic ${comparison.genericPerUnit ?? "per-unit price not available"}; printed ${comparison.brandedPerUnit ?? "MRP not usable"}; ${comparison.savingsPercent === null ? `no percentage (${comparison.savings})` : `saving ${String(comparison.savingsPercent)}%`}.`;
    return { content: [{ type: "text", text: `${text}\n${PRICE_ONLY_NOTE}${footer(p)}` }], structuredContent: { found: comparison !== null, comparison, ...p } };
  });
}
