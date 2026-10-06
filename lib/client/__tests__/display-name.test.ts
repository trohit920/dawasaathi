/**
 * @file Indian display names: built from the vocabulary, display only.
 */
import { expect, test } from "vitest";
import { VOCAB } from "@/lib/match/vocab";
import { DISPLAY_NAMES, displayMolecule, INDIAN_NAMES } from "../display-name";

test("every preferred Indian name is a reviewed synonym in the vocabulary", () => {
  const froms = new Set(VOCAB.synonyms.map((s) => s.from.toLowerCase()));
  expect([...INDIAN_NAMES].filter((n) => !froms.has(n))).toEqual([]);
  expect(DISPLAY_NAMES.get("acetaminophen")).toBe("paracetamol");
});

test.each([
  ["Acetaminophen", "Paracetamol"], ["acetaminophen", "paracetamol"], ["Amoxicillin", "Amoxycillin"],
  ["Metformin", "Metformin"], ["Acetaminophenx", "Acetaminophenx"], ["", ""],
])("displayMolecule(%s) = %s", (input, want) => {
  expect(displayMolecule(input)).toBe(want);
});
