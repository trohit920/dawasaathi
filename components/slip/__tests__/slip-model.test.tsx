/**
 * @file Slip model: entries, shared text (demo marker first, safety line last) and
 * word wrapping for the saved image.
 */
import { expect, test } from "vitest";
import { readingFromExtraction } from "@/lib/match/reading";
import { comp, strip } from "@/lib/match/__tests__/helpers";
import { type SlipWords, slipEntry, slipShareText, wrapText } from "../slip-model";

const READING = readingFromExtraction(strip([comp("Metformin", null, "500", "mg")])).reading;
const WORDS: SlipWords = { ask: "Ask", compositionLabel: "Composition", safety: "Safety", demoMarker: null, dataLine: null };

test("an entry without products has no generic lines and ends with the form", () => {
  const entry = slipEntry(READING, [], (code) => `Code ${code}`);
  expect(entry.generics).toEqual([]);
  expect(entry.composition[0]).toBe("Metformin 500 mg");
  expect(entry.composition.at(-1)).toBe("Tablets");
});

test.each([
  ["no marker", WORDS, "Ask"],
  ["demo marker first", { ...WORDS, demoMarker: "Demo" }, "[Demo]"],
])("share text, %s", (_, words, firstLine) => {
  const text = slipShareText([slipEntry(READING, [], String), slipEntry(READING, [], String)], words);
  const lines = text.split("\n");
  expect(lines[0]).toBe(firstLine);
  expect(lines.at(-1)).toBe("Safety");
  expect(lines.filter((l) => l.startsWith("Composition: "))).toHaveLength(2);
});

test("the data line sits just before the safety line", () => {
  const lines = slipShareText([slipEntry(READING, [], String)], { ...WORDS, dataLine: "Data v1" }).split("\n");
  expect(lines.slice(-2)).toEqual(["Data v1", "Safety"]);
});

test.each([
  ["fits on one line", "a b c", 10, ["a b c"]],
  ["wraps at the width", "aa bb cc", 5, ["aa bb", "cc"]],
  ["keeps an over-long word on its own line", "abcdefgh ij", 4, ["abcdefgh", "ij"]],
  ["empty text", "   ", 5, []],
])("wrapText %s", (_, text, width, want) => {
  expect(wrapText(text, width, (s) => s.length)).toEqual(want);
});
