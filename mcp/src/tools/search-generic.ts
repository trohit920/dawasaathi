/**
 * @file Tool search_generic: list catalogue products that contain a molecule (exact
 * molecule-name token match after normalisation; never fuzzy). Single-molecule products
 * come first, then combinations, each by drug code.
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { canonicalText } from "../../../lib/match/text";
import type { ServerData } from "../data";
import { footer, provenance, READ_ONLY } from "./common";

const RUPEE_DECIMALS = 2;

const MAX_RESULTS = 50;
const DEFAULT_LIMIT = 10;

const product = z.object({ drugCode: z.number(), genericName: z.string(), unitSize: z.string(), mrpInr: z.number() });

/** Products whose molecules include the (normalised) molecule name. */
export function searchGeneric(data: ServerData, molecule: string, limit: number): z.infer<typeof product>[] {
  const wanted = canonicalText(molecule);
  return [...data.catalogue.index.byKey.values()].flat()
    .filter((p) => p.composition.components.some((c) => c.molecule === wanted))
    .sort((a, b) => a.composition.components.length - b.composition.components.length || a.row.drugCode - b.row.drugCode)
    .slice(0, limit)
    .map((p) => ({ drugCode: p.row.drugCode, genericName: p.row.genericName, unitSize: p.row.unitSize, mrpInr: p.row.mrp }));
}

/** Register the tool. */
export function registerSearchGeneric(server: McpServer, data: ServerData): void {
  server.registerTool("search_generic", {
    title: "Search Jan Aushadhi generics by molecule",
    description: "List Jan Aushadhi products that contain the given molecule (exact name after spelling normalisation). This is a list, not a match: use match_composition to check a specific strip.",
    inputSchema: { molecule: z.string().min(1), limit: z.number().int().min(1).max(MAX_RESULTS).optional() },
    outputSchema: { products: z.array(product), safety: z.string(), attribution: z.string(), fetchedAtUtc: z.string() },
    annotations: READ_ONLY,
  }, ({ molecule, limit }) => {
    const products = searchGeneric(data, molecule, limit ?? DEFAULT_LIMIT);
    const p = provenance(data);
    const lines = products.length === 0 ? "No products contain this molecule." : products.map((x) => `${x.genericName} (drug code ${String(x.drugCode)}, ${x.unitSize}, Rs ${x.mrpInr.toFixed(RUPEE_DECIMALS)})`).join("\n");
    return { content: [{ type: "text", text: `${lines}${footer(p)}` }], structuredContent: { products, ...p } };
  });
}
