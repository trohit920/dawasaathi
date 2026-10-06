/**
 * @file MCP server tests through the SDK client over InMemoryTransport, on the
 * handwritten sample catalogue (no I/O). match_composition must agree with the app.
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { beforeAll, expect, test } from "vitest";
import { buildKendraData, type SourceKendra } from "../../../lib/kendra/data";
import { comp, SAMPLE_INDEX, strip } from "../../../lib/match/__tests__/helpers";
import { matchExtraction } from "../../../lib/match/match";
import type { StripExtraction } from "../../../lib/match/extraction-types";
import { createServer } from "../create-server";
import type { ServerData } from "../data";
import { SAFETY_LINE } from "../tools/common";

const kendraRows: SourceKendra[] = [
  { storeCode: "K1", pinCode: "110001", pinValid: true, stateId: 7, stateName: "Delhi", districtName: "New Delhi", kendraAddress: "Shop 1, Example Market", latitude: 28.6315, longitude: 77.2167, coordStatus: "valid" },
  { storeCode: "K2", pinCode: "110001", pinValid: true, stateId: 7, stateName: "Delhi", districtName: "New Delhi", kendraAddress: "[contact removed]", latitude: 28.64, longitude: 77.22, coordStatus: "valid" },
];
const built = buildKendraData(kendraRows);
const DATA: ServerData = {
  catalogue: { sourceUrl: "fixture", fetchedAtUtc: "2026-10-04T14:17:21Z", snapshot: "fixture", index: SAMPLE_INDEX },
  kendras: { fetched_at_utc: "2026-10-04T14:17:23Z", source_url: "fixture", count: built.index.length, rows: built.index },
  pins: built.pins,
  states: built.states,
  unverified: built.unverified,
};

let client: Client;

beforeAll(async () => {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await createServer(DATA).connect(serverSide);
  client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(clientSide);
});

/** Call a tool and return its structured content. */
async function call(name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const result = await client.callTool({ name, arguments: args });
  return result.structuredContent as Record<string, unknown>;
}

test("exactly four read-only tools with input and output schemas", async () => {
  const { tools } = await client.listTools();
  expect(tools.map((t) => t.name).sort()).toEqual(["compare_price", "find_kendras", "match_composition", "search_generic"]);
  for (const tool of tools) {
    expect(tool.inputSchema.type).toBe("object");
    expect(tool.outputSchema?.type).toBe("object");
    expect(tool.annotations).toMatchObject({ readOnlyHint: true, openWorldHint: false });
  }
});

const CASES: readonly [string, StripExtraction][] = [
  ["T8 tartrate", strip([comp("Metoprolol", "Tartrate", "50", "mg")])],
  ["T8 succinate never matches tartrate", strip([comp("Metoprolol", "Succinate", "50", "mg")])],
  ["T12 besilate eq. to", strip([comp("Amlodipine", "Besilate", "6.94", "mg", { eqTo: ["Amlodipine", "5", "mg"] })])],
  ["T12 plain amlodipine", strip([comp("Amlodipine", null, "5", "mg")])],
];

test.each(CASES)("match_composition agrees with the app matcher: %s", async (_label, extraction) => {
  const app = matchExtraction(extraction, SAMPLE_INDEX);
  const out = await call("match_composition", { components: extraction.components, dosage_form_as_printed: extraction.dosage_form_as_printed });
  expect(out.status).toBe(app.status);
  const codes = (out.products as { drugCode: number }[]).map((p) => p.drugCode);
  expect(codes).toEqual(app.status === "MATCH" ? app.products.map((p) => p.row.drugCode) : []);
  expect(out.safety).toBe(SAFETY_LINE);
  expect(String(out.attribution)).toContain("not affiliated with PMBI");
  expect(out.fetchedAtUtc).toBe("2026-10-04T14:17:21Z");
});

test("NO_SAFE_MATCH carries a reason and no product", async () => {
  const out = await call("match_composition", { components: [comp("Amlodipine", null, "7.5", "mg")], dosage_form_as_printed: "Tablets" });
  expect(out).toMatchObject({ status: "NO_SAFE_MATCH", reason: "STRENGTH_DIFFERS", products: [] });
});

test("CANNOT_VERIFY: molecule named only in an unparsed row, no product, honest text", async () => {
  const result = await client.callTool({ name: "match_composition", arguments: { components: [comp("Mifepristone", null, "200", "mg")], dosage_form_as_printed: "Tablets" } });
  expect(result.structuredContent).toMatchObject({ status: "CANNOT_VERIFY", reason: null, products: [] });
  expect(JSON.stringify(result.content)).toContain("cannot confirm an exact match");
});

test("search_generic ranks single-molecule products before combinations", async () => {
  const out = await call("search_generic", { molecule: "Paracetamol" });
  const names = (out.products as { genericName: string }[]).map((p) => p.genericName);
  const firstCombination = names.findIndex((n) => n.includes(" and "));
  expect(firstCombination).toBeGreaterThan(0);
  expect(names.slice(firstCombination).every((n) => n.includes(" and "))).toBe(true);
});

test("search_generic lists products containing the molecule (synonyms applied)", async () => {
  const out = await call("search_generic", { molecule: "Paracetamol" });
  expect((out.products as { drugCode: number }[]).map((p) => p.drugCode)).toEqual(expect.arrayContaining([1005]));
});

test("find_kendras by PIN: stock note; a fully scrubbed address is not ranked but listed with its fallback", async () => {
  const out = await call("find_kendras", { pin: "110001" });
  expect(out.stockNote).toContain("Stock not guaranteed");
  const kendras = out.kendras as { storeCode: string; distanceKm: number }[];
  expect(kendras.map((k) => k.storeCode)).toEqual(["K1"]);
  expect(out.unverified).toEqual([{ storeCode: "K2", address: "New Delhi, Delhi, 110001", district: "New Delhi", state: "Delhi", pin: "110001", status: "weak-address" }]);
  expect(out.precision).toBe("kendra-centroid");
});

test.each([
  [{ drugCode: 1005, printed_mrp_inr: "30.00", mrp_applies_to: "pack", pack_count: 10 }, "percent"],
  [{ drugCode: 1021, printed_mrp_inr: "30.00", mrp_applies_to: "pack", pack_count: 10 }, "priceNotListed"],
  [{ drugCode: 1005, printed_mrp_inr: null, mrp_applies_to: "unknown" }, "brandedPriceMissing"],
])("compare_price %#", async (args, savings) => {
  const out = await call("compare_price", args);
  expect((out.comparison as { savings: string }).savings).toBe(savings);
});

test("compare_price with an unknown drug code says so", async () => {
  expect(await call("compare_price", { drugCode: 999999, printed_mrp_inr: "1", mrp_applies_to: "pack" })).toMatchObject({ found: false, comparison: null });
});

test("compare_price says it compares prices only and points to match_composition", async () => {
  const result = await client.callTool({ name: "compare_price", arguments: { drugCode: 1001, printed_mrp_inr: "50", mrp_applies_to: "pack", pack_count: 10 } });
  expect(JSON.stringify(result.content)).toContain("does not check that the products are identical");
});
