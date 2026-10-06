/**
 * @file Evals display formatting.
 */
import { expect, test } from "vitest";
import { formatCount, formatInterval, formatMetricValue, metricKind } from "../format";

test.each([
  ["matcher_strip_self_match_rate", 1, "100.00%"],
  ["synthetic_safe_match_precision", 1, "100.00%"],
  ["synthetic_positive_recall", 0.99923, "99.92%"],
  ["catalogue_parse_coverage", 0.7844705882352941, "78.45%"],
  ["matcher_false_matches_negative", 0, "0"],
  ["unit_tests_typescript", 866, "866"],
  ["matcher_latency_p95_ms", 0.376, "0.376 ms"],
  ["cost_per_scan_usd", 0.0012, "0.0012 USD"],
])("%s = %s -> %s", (key, value, expected) => {
  expect(formatMetricValue(key, value)).toBe(expected);
});

test("counts use Indian grouping and are integers", () => {
  expect(formatCount(237667)).toBe("2,37,667");
  expect(metricKind("synthetic_negative_false_matches")).toBe("count");
});

test("intervals of a rate and of a false-match rate are percentages", () => {
  expect(formatInterval("synthetic_safe_match_precision", [0.999344, 1])).toBe("99.93% to 100.00%");
  expect(formatInterval("synthetic_negative_false_matches", [0, 0.000416])).toBe("0.00% to 0.04%");
});
