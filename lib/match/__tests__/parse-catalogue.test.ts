/**
 * @file Catalogue build, index and serialisation tests on the handwritten sample.
 */
import { expect, test } from "vitest";
import { buildArtifacts, toCatalogueRow } from "../catalogue-build";
import { CatalogueError } from "../errors";
import { matchComposition } from "../match";
import { loadCatalogue } from "../serialise";
import { selfMatch } from "../self-match";
import { NotParseableReason } from "../types";
import { SAMPLE_INDEX, SAMPLE_PARSED, SAMPLE_ROWS, sampleProduct } from "./helpers";

const SOURCE = { sourceUrl: "fixture", fetchedAtUtc: "2026-10-04T00:00:00Z", snapshot: "fixture" };

test("unparseable rows are kept aside, never indexed", () => {
  const reasons = SAMPLE_INDEX.notParseable.map((r) => r.reason);
  expect(reasons).toEqual(
    expect.arrayContaining([
      NotParseableReason.SurgicalGroup,
      NotParseableReason.UnitMissing,
      NotParseableReason.Kit,
      NotParseableReason.PercentBasisMissing,
      NotParseableReason.ValueCountMismatch,
      NotParseableReason.MultivitaminWithoutStrengths,
    ]),
  );
  const indexed = [...SAMPLE_INDEX.byKey.values()].flat().map((p) => p.row.drugCode);
  for (const row of SAMPLE_INDEX.notParseable) {
    expect(indexed).not.toContain(row.row.drugCode);
  }
  expect(SAMPLE_INDEX.parsedCount + SAMPLE_INDEX.notParseable.length).toBe(SAMPLE_ROWS.length);
});

test("build report counts add up", () => {
  const { report, parsed, notParseable } = buildArtifacts(SAMPLE_ROWS, SOURCE);
  const counts = report.counts as Record<string, number>;
  expect(counts.rows).toBe(SAMPLE_ROWS.length);
  expect(counts.parsed).toBe(parsed.length);
  expect((counts.surgical_excluded ?? 0) + (counts.not_parseable_medicines ?? 0)).toBe(notParseable.length);
  const byForm = report.by_form as Record<string, number>;
  expect(Object.values(byForm).reduce((a, b) => a + b, 0)).toBe(parsed.length);
});

test("catalogue.json round-trips and matches identically", () => {
  const { catalogue } = buildArtifacts(SAMPLE_ROWS, SOURCE);
  const loaded = loadCatalogue(JSON.parse(JSON.stringify(catalogue)) as unknown);
  expect(loaded.index.parsedCount).toBe(SAMPLE_INDEX.parsedCount);
  for (const product of SAMPLE_PARSED) {
    if (product.kind === "parsed") {
      const before = matchComposition(product.composition, SAMPLE_INDEX);
      const after = matchComposition(product.composition, loaded.index);
      expect(JSON.stringify(after, (_k, v: unknown) => (typeof v === "bigint" ? v.toString() : v))).toBe(
        JSON.stringify(before, (_k, v: unknown) => (typeof v === "bigint" ? v.toString() : v)),
      );
    }
  }
});

test.each([
  [{}],
  [{ version: 2, source_url: "", fetched_at_utc: "", snapshot: "", products: [] }],
  [{ version: 1, source_url: "", fetched_at_utc: "", snapshot: "", products: [{ drugCode: 1 }] }],
])("corrupt catalogue raises CatalogueError (%#)", (json) => {
  expect(() => loadCatalogue(json)).toThrow(CatalogueError);
});

test("toCatalogueRow drops extra fields", () => {
  const extra = { ...sampleProduct(1001).row, productId: 5, status: 1 };
  expect(Object.keys(toCatalogueRow(extra)).sort()).toEqual(["drugCode", "genericName", "groupName", "mrp", "unitSize"]);
});

test("self-match on the sample catalogue is complete with zero cross matches", () => {
  const stats = selfMatch(SAMPLE_INDEX);
  expect(stats.products).toBe(SAMPLE_INDEX.parsedCount);
  expect(stats.selfMatched).toBe(stats.products);
  expect(stats.crossFalseMatches).toBe(0);
});
