/**
 * @file Spelling suggestions: distance cases and the misspellings the tester found.
 */
import { expect, test } from "vitest";
import { closeSpellings, editDistance } from "../edit-distance";

const NAMES = ["amoxicillin", "amoxycillin", "acetaminophen", "metformin", "atorvastatin", "pantoprazole", "azithromycin", "montelukast", "telmisartan", "amlodipine"];

test.each([
  ["", "", 0], ["abc", "abc", 0], ["abc", "abd", 1], ["abc", "acb", 1], ["abc", "", 3], ["kitten", "sitting", 3],
])("editDistance(%s, %s) = %i", (a, b, d) => {
  expect(editDistance(a, b)).toBe(d);
});

test.each([
  ["Amoxycilin", "amoxycillin"], ["Amoxicilin", "amoxicillin"], ["Metformine", "metformin"], ["Atorvastin", "atorvastatin"],
  ["Pantaprazole", "pantoprazole"], ["Azithromicin", "azithromycin"], ["Montelucast", "montelukast"], ["Telmisartn", "telmisartan"],
])("%s suggests %s", (typed, want) => {
  expect(closeSpellings(typed, NAMES)).toContain(want);
});

test.each([["Amlo"], ["metformin"], ["xyzzyqwerty"]])("no suggestion for %s (short, exact or far)", (typed) => {
  expect(closeSpellings(typed, NAMES)).toEqual([]);
});
