/**
 * @file Fact filling and the fact table builder.
 */
import { expect, test } from "vitest";
import { buildFactTable, buildLogRows, type Fact, FactInputError, type FactInputs } from "../fact-build";
import { fillTemplate, pendingKeys, UnresolvedFactError } from "../fill";

const FACTS: Record<string, Fact> = {
  tests: { display: "876", status: "measured", source: "r" },
  photo: { display: "pending", status: "pending", source: "r" },
};

test("fills known facts", () => {
  expect(fillTemplate("{{fact:tests}} tests", FACTS, "t")).toBe("876 tests");
});

test.each([["{{fact:nope}}"], ["{{fact:tests}} and {{fact:Bad-Key}}"], ["{{facts:tests}}"]])("fails on unresolved %s", (template) => {
  expect(() => fillTemplate(template, FACTS, "t")).toThrow(UnresolvedFactError);
});

test("reports pending keys", () => {
  expect(pendingKeys("{{fact:tests}} {{fact:photo}}", FACTS)).toEqual(["photo"]);
});

const STATE = "## Build log\n| Date | Phase | Hours | API cost (USD) | Notes |\n| --- | --- | --- | --- | --- |\n| 2026-10-04 | 0 | | 0.00 | x |\n| 2026-10-04 | WP0 | 0.12 | 0.00 | y |\n| 2026-10-05 | WP5 | 0.60 | 0.00 | z |\n";

test("build log rows parse, blank hours are null", () => {
  expect(buildLogRows(STATE)).toEqual([{ phase: "0", hours: null, cost: 0 }, { phase: "WP0", hours: 0.12, cost: 0 }, { phase: "WP5", hours: 0.6, cost: 0 }]);
});

const measured = (value: number, n: number | null = null): { value: number; status: string; n: number | null; ci95: [number, number] | null } => ({ value, status: "measured", n, ci95: [0.9993, 1] });
const INPUTS: FactInputs = {
  results: {
    unit_tests_typescript: measured(876), unit_tests_python: measured(215), matcher_false_matches_negative: measured(0, 237667),
    synthetic_safe_match_precision: measured(1, 5622), synthetic_negative_false_matches: measured(0, 8871), matcher_latency_p95_ms: measured(0.376), catalogue_parse_coverage: measured(0.78447),
    real_photo_safe_match_precision: { value: null, status: "pending" },
  },
  buildReport: { fetched_at_utc: "2026-10-04T15:17:13Z", counts: { rows: 2439, medicines: 2125 } },
  catalogueMeta: { fetched_at_utc: "2026-10-04T15:17:13Z", products: 1667 },
  kendraMeta: { fetched_at_utc: "2026-10-04T15:17:16Z", count: 20873, unverified_count: 227 },
  pinMeta: { pins: 19586, located: 16590 },
  stateMarkdown: STATE,
  cited: { cited_x: { value: "43.4%", label: "l", source: "s", url: "u", asOf: "2022-23" } },
};

test("fact table: measured, derived, pending and cited facts", () => {
  const t = buildFactTable(INPUTS);
  expect(t.unit_tests_total?.display).toBe("1,091");
  expect(t.mutation_checks?.display).toBe("237,667");
  expect(t.synthetic_precision?.display).toBe("100.00%");
  expect(t.real_photo_safe_match_precision).toEqual({ display: "pending", status: "pending", source: "evals/results.json" });
  expect(t.kendra_fetched?.display).toBe("4 Oct 2026");
  expect(t.build_hours).toBeUndefined();
  expect(t.build_api_cost_usd?.display).toBe("US$0.00");
  expect(t.cited_x?.status).toBe("cited");
  expect(t.cited_x_asof?.display).toBe("2022-23");
});

test("a metric that is not measured cannot become a fact", () => {
  expect(() => buildFactTable({ ...INPUTS, results: { ...INPUTS.results, unit_tests_python: { value: null, status: "pending" } } })).toThrow(FactInputError);
});

test("PIN facts come from the PIN directory meta, share rounded down", () => {
  const facts = buildFactTable(INPUTS);
  expect([facts.pins_total?.display, facts.pins_located?.display, facts.pins_located_share?.display]).toEqual(["19,586", "16,590", "84%"]);
  expect(facts.pins_located_share?.source).toContain("pins/meta.json");
  expect(() => buildFactTable({ ...INPUTS, pinMeta: { pins: 10, located: 11 } })).toThrow(FactInputError);
});
