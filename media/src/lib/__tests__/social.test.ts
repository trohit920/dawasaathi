/**
 * @file Social copy rendering: status header, blockers, pending facts, X length.
 */
import { expect, test } from "vitest";
import type { Fact } from "../fact-build";
import { UnresolvedFactError } from "../fill";
import { renderPost, xLength } from "../social";

const FACTS: Record<string, Fact> = {
  tests: { display: "900", status: "measured", source: "r" },
  photo: { display: "pending", status: "pending", source: "r" },
};

test.each([
  ["hello", 5],
  ["दवा", 3],
  ["see https://example.org/a/very/long/path/that/is/long", 27],
  ["あ", 2],
])("xLength(%j) = %d", (post, expected) => {
  expect(xLength(post)).toBe(expected);
});

test("ready post", () => {
  const r = renderPost("<!--\nplatform: x\n-->\n{{fact:tests}} tests\n---post---\nsecond", FACTS, "t");
  expect(r.text.startsWith("STATUS: READY\n")).toBe(true);
  expect(r.posts).toEqual(["900 tests", "second"]);
});

test("pending facts and manual blockers block the post", () => {
  const r = renderPost("<!--\nblocker: npm publish not allowed until data permission\n-->\nPrecision {{fact:photo}}", FACTS, "t");
  expect(r.blocked).toBe(true);
  expect(r.text.split("\n")[0]).toBe("STATUS: BLOCKED (npm publish not allowed until data permission; pending metrics: photo)");
});

test("unresolved fact fails", () => {
  expect(() => renderPost("{{fact:nope}}", FACTS, "t")).toThrow(UnresolvedFactError);
});
