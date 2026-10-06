/**
 * @file README numbers: table rendering, staleness and the prose allowlist.
 */
import { expect, test } from "vitest";
import { BLOCK_END, BLOCK_START, checkReadme, ReadmeNumbersError, renderTable, type ResultMetric, unexpectedNumbers, withTable } from "../readme-numbers";

const METRICS: Record<string, ResultMetric> = {
  b_rate: { value: 1, status: "measured", n: 30, ci95: [0.88, 1] },
  a_pending: { value: null, status: "pending", n: null },
};
const readme = (body: string): string => `# T\n\n${body}\n\n${BLOCK_START}\n${renderTable(METRICS)}\n${BLOCK_END}\n`;

test("table is sorted by key and shows pending without n", () => {
  const table = renderTable(METRICS);
  expect(table.split("\n")[2]).toBe("| `a_pending` | pending |  |  | pending |");
  expect(table.split("\n")[3]).toBe("| `b_rate` | 1 | 30 | [0.88, 1] | measured |");
});

test.each([
  ["Works in 9 languages.", []],
  ["Works in 9 languages and 12 demos.", []],
  ["Saves 50% on average.", ["50"]],
  ["Version `15.5` and [link](https://x.org/7) are ignored.", []],
  ["Code\n```\nnpm i 42\n```\nignored.", []],
])("prose numbers in %j", (body, expected) => {
  expect(unexpectedNumbers(readme(body), new Set(["9", "12"]))).toEqual(expected);
});

test("a stale table is reported, a fresh one is not", () => {
  const fresh = readme("text");
  expect(checkReadme(fresh, METRICS, new Set())).toEqual([]);
  const stale = withTable(fresh, "| old |");
  expect(checkReadme(stale, METRICS, new Set())[0]).toContain("stale");
});

test("missing markers raise a domain error", () => {
  expect(() => checkReadme("# no markers", METRICS, new Set())).toThrow(ReadmeNumbersError);
});
