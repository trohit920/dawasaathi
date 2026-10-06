/**
 * @file Client-side constraint checks, hints and the cost model.
 */
import { expect, test } from "vitest";
import { actualCostUsd, estimateMaxCostUsd, type ModelPricing, pricingFor } from "../cost";
import { plausibilityHints } from "../extract";
import { constraintProblems, type ModelExtraction } from "../schema";
import { FIXTURES } from "./fake-fetch";

const clean = JSON.parse(FIXTURES.clean.content[0]?.text ?? "{}") as ModelExtraction;
const baseComponent = clean.components[0] ?? null;
const withComponent = (patch: Partial<ModelExtraction["components"][number]>): ModelExtraction => ({
  ...clean,
  components: baseComponent === null ? [] : [{ ...baseComponent, ...patch }],
});

test.each([
  ["clean", clean, []],
  ["letter O in number", withComponent({ strength_value: "5O0" }), ["components.0.strength_value"]],
  ["negative", withComponent({ strength_value: "-5" }), ["components.0.strength_value"]],
  ["bad per volume", withComponent({ per_volume_value: "five" }), ["components.0.decimal"]],
  ["pack count zero", { ...clean, pack_count: 0 }, ["pack_count"]],
  ["mrp with symbol", { ...clean, printed_mrp_inr: "Rs.45" }, ["decimal_fields"]],
])("constraintProblems: %s", (_label, value, expected) => {
  expect(constraintProblems(value)).toEqual(expected);
});

test("strength hint only when catalogue knows the molecule and lacks the value", () => {
  const known = (molecule: string): ReadonlySet<string> | null => (molecule === "acetaminophen" ? new Set(["650 mg"]) : null);
  expect(plausibilityHints(clean, known).map((h) => h.code)).toEqual(["STRENGTH_NOT_IN_CATALOGUE"]);
  expect(plausibilityHints(clean, () => null)).toEqual([]);
  expect(plausibilityHints({ ...clean, printed_mrp_inr: "25000" }).map((h) => h.code)).toEqual(["MRP_UNUSUAL"]);
});

/** Pricing that must exist in the table. */
function priced(model: string): ModelPricing {
  const p = pricingFor(model);
  if (p === null) throw new TypeError(`${model} is not priced`);
  return p;
}

test("cost model uses the configured model's prices", () => {
  const haiku = priced("claude-haiku-4-5-20251001");
  expect(actualCostUsd(haiku, [{ inputTokens: 1_000_000, outputTokens: 0 }])).toBeCloseTo(1, 10);
  expect(actualCostUsd(haiku, [{ inputTokens: 0, outputTokens: 1_000_000 }])).toBeCloseTo(5, 10);
  expect(estimateMaxCostUsd(haiku, 1)).toBeCloseTo(4000 * haiku.inputUsdPerToken + 1024 * haiku.outputUsdPerToken, 12);
  expect(estimateMaxCostUsd(haiku)).toBeCloseTo(2 * estimateMaxCostUsd(haiku, 1), 12);
  const opus = priced("claude-opus-5-5");
  expect(estimateMaxCostUsd(opus)).toBeCloseTo(4 * estimateMaxCostUsd(haiku), 12);
});

test.each(["gpt-4o", "claude-unknown-9", ""])("an unpriced model (%j) has no pricing", (model) => {
  expect(pricingFor(model)).toBeNull();
});
