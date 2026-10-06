/**
 * @file Local-only data test: self-match on the real catalogue built from the snapshot.
 * Requires public/data/catalogue.json (npm run data:build). Asserts only; the published
 * numbers are written by npm run evals:matcher, never by a test.
 */
import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { selfMatch } from "../../lib/match/self-match";
import { loadCatalogue } from "../../lib/match/serialise";

const CATALOGUE = "public/data/catalogue.json";

test("every parsed product matches itself and only canonically identical rows", () => {
  expect(existsSync(CATALOGUE), `${CATALOGUE} missing: run npm run data:build`).toBe(true);
  const catalogue = loadCatalogue(JSON.parse(readFileSync(CATALOGUE, "utf8")) as unknown);
  const stats = selfMatch(catalogue.index);
  expect(stats.failures).toEqual([]);
  expect(stats.selfMatched).toBe(stats.products);
  expect(stats.crossFalseMatches).toBe(0);
});
