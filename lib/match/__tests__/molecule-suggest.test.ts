/**
 * @file Molecule autocomplete ranking, synonym and typo aliases (pure).
 */
import { expect, test } from "vitest";
import { buildMoleculeIndex, suggestMolecules } from "../molecule-suggest";

const INDEX = buildMoleculeIndex(["paracetamol", "amoxicillin", "clavulanic acid", "metformin", "amlodipine", "furosemide", "Paracetamol"]);
const names = (q: string, limit?: number): string[] => suggestMolecules(INDEX, q, limit).map((s) => s.molecule);

test("prefix matches, shortest first, real names only", () => {
  expect(names("am")).toEqual(["amlodipine", "amoxicillin"]);
  expect(suggestMolecules(INDEX, "am").every((s) => s.via === null)).toBe(true);
});

test("an exact name ranks first and duplicates in the catalogue collapse", () => {
  expect(names("paracetamol")).toEqual(["paracetamol"]);
});

test("a word inside a multi-word name matches by prefix", () => {
  expect(names("clav")).toEqual(["clavulanic acid"]);
  expect(names("acid")).toEqual(["clavulanic acid"]);
});

test("a vocabulary synonym suggests the catalogue molecule and says which alias matched", () => {
  expect(suggestMolecules(INDEX, "amoxy")).toEqual([{ molecule: "amoxicillin", via: "amoxycillin" }]);
  expect(suggestMolecules(INDEX, "frusem")).toEqual([{ molecule: "furosemide", via: "frusemide" }]);
});

test("substring matching needs at least 3 characters", () => {
  expect(names("ce")).toEqual([]);
  expect(names("cet")).toEqual(["paracetamol"]);
});

test.each(["", "   ", "zzz"])("query %j gives nothing", (q) => {
  expect(names(q)).toEqual([]);
});

test("case and spacing are ignored, and the limit applies", () => {
  expect(names("  METF ")).toEqual(["metformin"]);
  expect(names("a", 1)).toEqual(["amlodipine"]);
  expect(names("a", 0)).toEqual([]);
});

test("aliases that point outside the catalogue are not offered", () => {
  expect(names("lignoc")).toEqual([]);
});
