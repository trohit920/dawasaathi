/**
 * @file Strength phrase parsing (F5, F6 and value groups).
 */
import { expect, test } from "vitest";
import { toFractionString } from "../rational";
import { findStrengths, parseSingleStrength, parseValueGroup, phraseToSet, type StrengthPhrase } from "../strength";
import type { Strength } from "../types";

/** Render a phrase's StrengthSet as 'total | perMl'. */
function describeSet(phrase: StrengthPhrase): string {
  const set = phraseToSet(phrase);
  const show = (s: Strength | null): string => (s === null ? "-" : `${toFractionString(s.amount)} ${s.dim}`);
  return `${show(set.total)} | ${show(set.perMl)}`;
}

test.each([
  ["500mg", "500 mass | -"],
  ["12.5 mg", "25/2 mass | -"],
  ["5mg", "5 mass | -"],
  ["5 mg", "5 mass | -"],
  ["5mg", "5 mass | -"],
  ["1.5 g", "1500 mass | -"],
  ["200 mcg", "1/5 mass | -"],
  ["60000 iu", "60000 iu | -"],
  ["40 iu per ml", "- | 40 iu"],
  ["4 mg per ml", "- | 4 mass"],
  ["80 mg per 2ml", "- | 40 mass"],
  ["100mg/5ml", "- | 20 mass"],
  ["15mg/5ml", "- | 3 mass"],
  ["20mg/ml", "- | 20 mass"],
  ["2% w/w", "2 percent_ww | -"],
  ["0.5%w/v", "1/2 percent_wv | -"],
  ["9% v/v", "9 percent_vv | -"],
  ["1% w / v", "1 percent_wv | -"],
])("F5/F6 %s", (text, expected) => {
  const phrase = parseSingleStrength(text);
  expect(phrase).not.toBeNull();
  expect(typeof phrase === "object" && phrase !== null ? describeSet(phrase) : phrase).toBe(expected);
});

test.each([
  ["2%", "PERCENT_BASIS_MISSING"],
  ["0 mg", "ZERO_VALUE"],
  ["5 mg per 0 ml", "ZERO_VALUE"],
])("problem %s -> %s", (text, expected) => {
  expect(parseSingleStrength(text)).toBe(expected);
});

test.each(["mg", "five mg", "5 mg and 10 mg", "b12"])("not a single strength: %j", (text) => {
  expect(parseSingleStrength(text)).toBeNull();
});

test.each([
  ["0.5/20 mg", ["1/2", "20"]],
  ["25/ 20mg", ["25", "20"]],
  ["50/12.5 mg", ["50", "25/2"]],
  ["200mg + 50mg", ["200", "50"]],
  ["5/1.5 mg", ["5", "3/2"]],
])("value group %s", (text, expected) => {
  const group = parseValueGroup(text);
  expect(Array.isArray(group) ? group.map((p) => toFractionString(p.strength.amount)) : group).toEqual(expected);
});

test("slash percent without basis is PERCENT_BASIS_MISSING", () => {
  expect(parseValueGroup("0.05/2%")).toBe("PERCENT_BASIS_MISSING");
});

test("strengths inside letters are not read (vitamin d3, b12)", () => {
  expect(findStrengths("vitamin d3 60000 iu")).toHaveLength(1);
  expect(findStrengths("methylcobalamin1500mcg")).toHaveLength(0);
});
