/**
 * @file Tool match_composition: the app's deterministic matcher on a confirmed
 * composition. MATCH lists identical products only; otherwise a reason, never a product.
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { extractedComponentSchema } from "../../../lib/match/extraction-schema";
import type { StripExtraction } from "../../../lib/match/extraction-types";
import { matchExtraction } from "../../../lib/match/match";
import type { ServerData } from "../data";
import { footer, provenance, READ_ONLY } from "./common";

const input = {
  components: z.array(extractedComponentSchema).min(1),
  dosage_form_as_printed: z.string().min(1),
  release_as_printed: z.string().nullable().optional(),
};

/** Summary of a match result for tools. */
export interface MatchSummary {
  readonly status: string;
  readonly reason: string | null;
  readonly products: readonly { readonly drugCode: number; readonly genericName: string; readonly unitSize: string; readonly mrpInr: number }[];
}

/** User-facing text for CANNOT_VERIFY (same wording as the app). */
export const CANNOT_VERIFY_TEXT = "CANNOT_VERIFY: The Jan Aushadhi list may include this medicine, but DawaSaathi cannot confirm an exact match. Show this strip at a Kendra or to your pharmacist.";

/** Run the matcher on tool input. */
export function matchComposition(data: ServerData, args: { components: StripExtraction["components"]; dosage_form_as_printed: string; release_as_printed?: string | null | undefined }): MatchSummary {
  const extraction: StripExtraction = {
    is_medicine_pack: true, composition_printed: true, brand_name: null, components: args.components,
    dosage_form_as_printed: args.dosage_form_as_printed, release_as_printed: args.release_as_printed ?? null,
    pack_count: null, pack_volume_ml: null, printed_mrp_inr: null, mrp_applies_to: "unknown", unreadable_fields: [],
  };
  const result = matchExtraction(extraction, data.catalogue.index);
  if (result.status === "MATCH") {
    return { status: "MATCH", reason: null, products: result.products.map((p) => ({ drugCode: p.row.drugCode, genericName: p.row.genericName, unitSize: p.row.unitSize, mrpInr: p.row.mrp })) };
  }
  return { status: result.status, reason: result.status === "NOT_IN_CATALOGUE" || result.status === "CANNOT_VERIFY" ? null : result.reason, products: [] };
}

/** Register the tool. */
export function registerMatchComposition(server: McpServer, data: ServerData): void {
  server.registerTool("match_composition", {
    title: "Exact Jan Aushadhi match for a confirmed composition",
    description: "Returns only products whose every salt, salt form, strength, release type and dosage form are identical. Anything else is NO_SAFE_MATCH with a reason; CANNOT_VERIFY when the list names these molecules only in rows that cannot be checked automatically (no product is returned); NOT_IN_CATALOGUE only when no row names them. Never a closest match. Pass the composition exactly as printed and confirmed by a person.",
    inputSchema: input,
    outputSchema: { status: z.string(), reason: z.string().nullable(), products: z.array(z.object({ drugCode: z.number(), genericName: z.string(), unitSize: z.string(), mrpInr: z.number() })), safety: z.string(), attribution: z.string(), fetchedAtUtc: z.string() },
    annotations: READ_ONLY,
  }, (args) => {
    const summary = matchComposition(data, args);
    const p = provenance(data);
    const text = summary.status === "MATCH"
      ? `Exact match:\n${summary.products.map((x) => `${x.genericName} (drug code ${String(x.drugCode)})`).join("\n")}`
      : summary.status === "CANNOT_VERIFY"
        ? CANNOT_VERIFY_TEXT
        : `${summary.status}${summary.reason === null ? "" : `: ${summary.reason}`}. Show the strip to a pharmacist.`;
    return { content: [{ type: "text", text: `${text}${footer(p)}` }], structuredContent: { ...summary, ...p } };
  });
}
