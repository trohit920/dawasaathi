/**
 * @file Local-only data test: each demo strip gives its designed outcome against the
 * real catalogue (needs public/data/catalogue.json).
 */
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { deriveExtraction } from "../../lib/demo/derive-extraction";
import { DEMO_GALLERY } from "../../lib/demo/gallery";
import { matchExtraction } from "../../lib/match/match";
import { loadCatalogue } from "../../lib/match/serialise";

const CATALOGUE = loadCatalogue(JSON.parse(readFileSync("public/data/catalogue.json", "utf8")) as unknown);

test.each(DEMO_GALLERY.map((s) => [s.id, s] as const))("demo %s gives its designed outcome", (_id, spec) => {
  const result = matchExtraction(deriveExtraction(spec), CATALOGUE.index);
  expect(result.status).toBe(spec.expected.status);
  if (result.status === "MATCH" && spec.expected.status === "MATCH") {
    expect(result.products.map((p) => p.row.drugCode)).toEqual(expect.arrayContaining([...spec.expected.drugCodes]));
  }
});
