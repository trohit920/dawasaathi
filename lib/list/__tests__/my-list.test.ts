/**
 * @file My list: adding, de-duplicating, capping, removing and parsing stored data.
 */
import { expect, test } from "vitest";
import { readingFromExtraction } from "@/lib/match/reading";
import { comp, strip } from "@/lib/match/__tests__/helpers";
import { addItem, hasItem, type ListItem, MAX_LIST_ITEMS, parseList, removeItem } from "../my-list";

/** A confirmed-shape item for a molecule and strength. */
function item(molecule: string, value: string, demoId: string | null = null): ListItem {
  return { reading: readingFromExtraction(strip([comp(molecule, null, value, "mg")])).reading, demoId };
}

test("adds a new item and reports it", () => {
  const { list, outcome } = addItem([], item("Paracetamol", "500"));
  expect(outcome).toBe("added");
  expect(list).toHaveLength(1);
});

test.each([
  ["same reading", item("Paracetamol", "500"), "duplicate", 1],
  ["different strength", item("Paracetamol", "650"), "added", 2],
  ["different molecule", item("Metformin", "500"), "added", 2],
] as const)("second item, %s -> %s", (_, second, outcome, length) => {
  const first = addItem([], item("Paracetamol", "500")).list;
  const result = addItem(first, second);
  expect(result.outcome).toBe(outcome);
  expect(result.list).toHaveLength(length);
});

test("a full list refuses more items", () => {
  const full = Array.from({ length: MAX_LIST_ITEMS }, (_, i) => item("Paracetamol", String(100 + i)));
  expect(addItem(full, item("Metformin", "500"))).toEqual({ list: full, outcome: "full" });
});

test("removes by index and ignores out-of-range indexes", () => {
  const list = [item("Paracetamol", "500"), item("Metformin", "500")];
  expect(removeItem(list, 0)).toEqual([list[1]]);
  expect(removeItem(list, 5)).toEqual(list);
  expect(hasItem(removeItem(list, 0), item("Paracetamol", "500"))).toBe(false);
});

test.each([
  ["not an array", { a: 1 }],
  ["bad reading", [{ reading: { components: "x" }, demoId: null }]],
  ["bad demo id", [{ reading: item("Paracetamol", "500").reading, demoId: "abc" }]],
  ["too many", Array.from({ length: MAX_LIST_ITEMS + 1 }, () => item("Paracetamol", "500"))],
])("parseList rejects %s", (_, raw) => {
  expect(parseList(raw)).toBeNull();
});

test("parseList accepts a stored list round trip", () => {
  const list = [item("Paracetamol", "500", "01"), item("Metformin", "500")];
  expect(parseList(JSON.parse(JSON.stringify(list)) as unknown)).toEqual(list);
});
