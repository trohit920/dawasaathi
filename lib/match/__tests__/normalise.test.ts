/**
 * @file Strip extraction normalisation: eq-to handling, units, releases and rejections.
 */
import { expect, test } from "vitest";
import { isInvalidInput, normaliseExtraction } from "../normalise-extraction";
import { toFractionString } from "../rational";
import type { StripExtraction } from "../extraction-types";
import { comp, strip } from "./helpers";

/** Render a normalised strip as compact text, or INVALID:reason. */
function render(extraction: StripExtraction): string {
  const result = normaliseExtraction(extraction);
  if (isInvalidInput(result)) {
    return `INVALID:${result.reason}`;
  }
  const parts = result.components.map((c) => {
    const total = c.strength.total === null ? "-" : `${toFractionString(c.strength.total.amount)}${c.strength.total.dim}`;
    const perMl = c.strength.perMl === null ? "-" : `${toFractionString(c.strength.perMl.amount)}${c.strength.perMl.dim}`;
    return `${c.molecule}|${c.saltForm ?? "_"}|${total}|${perMl}|${c.release}|${c.basis}`;
  });
  return `${parts.join(" ; ")} :: ${result.dosageForm}`;
}

test.each([
  ["salt typed into molecule field", strip([comp("Metformin Hydrochloride", null, "500", "mg")]), "metformin|hydrochloride|500mass|-|IR|as_labelled :: tablet"],
  ["salt in its own field", strip([comp("Metformin", "Hydrochloride", "500", "mg")]), "metformin|hydrochloride|500mass|-|IR|as_labelled :: tablet"],
  ["eq-to base value", strip([comp("Amlodipine", "Besylate", "6.94", "mg", { eqTo: ["Amlodipine", "5", "mg"] })]), "amlodipine|besilate|5mass|-|IR|base_eq :: tablet"],
  ["eq-to elemental", strip([comp("Calcium", "Carbonate", "1250", "mg", { eqTo: ["Elemental Calcium", "500", "mg"] })]), "calcium|carbonate|500mass|-|IR|elemental :: tablet"],
  ["per 5 ml becomes per ml", strip([comp("Amoxicillin", null, "125", "mg", { perValue: "5" })], "Oral Suspension"), "amoxicillin|_|-|25mass|IR|as_labelled :: oral_suspension"],
  ["per ml without value", strip([comp("Insulin", null, "100", "IU", { perUnit: "ml" })], "Injection"), "insulin|_|-|100iu|IR|as_labelled :: injection"],
  ["percent w/v", strip([comp("Timolol", "Maleate", "0.5", "% w/v")], "Eye Drops"), "timolol|maleate|1/2percent_wv|-|IR|as_labelled :: eye_drops"],
  ["release from dosage text", strip([comp("Metformin", null, "500", "mg")], "Sustained Release Tablets"), "metformin|_|500mass|-|SR|as_labelled :: tablet"],
  ["release from release field", strip([comp("Metformin", null, "500", "mg")], "Tablets", { release: "ER" }), "metformin|_|500mass|-|ER|as_labelled :: tablet"],
  ["component release overrides none", strip([comp("Metformin", null, "500", "mg", { release: "SR" }), comp("Glimepiride", null, "1", "mg")]), "metformin|_|500mass|-|SR|as_labelled ; glimepiride|_|1mass|-|IR|as_labelled :: tablet"],
  ["S(-) prefix canonical", strip([comp("S(-)Amlodipine", null, "2.5", "mg")]), "s-amlodipine|_|5/2mass|-|IR|as_labelled :: tablet"],
  ["leading cation word order", strip([comp("Sodium Valproate", null, "200", "mg")]), "valproic acid|sodium|200mass|-|IR|as_labelled :: tablet"],
  ["trailing cation word order", strip([comp("Valproate", "Sodium", "200", "mg")]), "valproic acid|sodium|200mass|-|IR|as_labelled :: tablet"],
])("%s", (_label, extraction, expected) => {
  expect(render(extraction)).toBe(expected);
});

test.each([
  ["conflicting releases", strip([comp("Metformin", null, "500", "mg")], "SR Tablets", { release: "ER" }), "INVALID:UNKNOWN_RELEASE"],
  ["component release conflicts with product", strip([comp("Metformin", null, "500", "mg", { release: "ER" })], "SR Tablets"), "INVALID:UNKNOWN_RELEASE"],
  ["two dosage forms", strip([comp("Metformin", null, "500", "mg")], "Tablets and Capsules"), "INVALID:UNKNOWN_DOSAGE_FORM"],
  ["empty molecule", strip([comp("", null, "500", "mg")]), "INVALID:MISSING_MOLECULE"],
  ["per volume in grams", strip([comp("Amoxicillin", null, "125", "mg", { perValue: "5", perUnit: "g" })], "Oral Suspension"), "INVALID:UNKNOWN_UNIT"],
  ["zero volume", strip([comp("Amoxicillin", null, "125", "mg", { perValue: "0" })], "Oral Suspension"), "INVALID:INVALID_STRENGTH"],
  ["percent without basis", strip([comp("Clotrimazole", null, "1", "%")], "Cream"), "INVALID:UNKNOWN_UNIT"],
  ["eq-to unit unknown", strip([comp("Amlodipine", "Besilate", "6.94", "mg", { eqTo: ["Amlodipine", "5", "grains"] })]), "INVALID:UNKNOWN_UNIT"],
])("rejects %s", (_label, extraction, expected) => {
  expect(render(extraction)).toBe(expected);
});
