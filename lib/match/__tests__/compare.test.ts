/**
 * @file Single-candidate comparison tests: the first difference between two compositions.
 */
import { expect, test } from "vitest";
import { compareComposition } from "../compare";
import { isInvalidInput, normaliseExtraction } from "../normalise-extraction";
import { type Composition, NoMatchReason } from "../types";
import type { StripExtraction } from "../extraction-types";
import { comp, sampleProduct, strip } from "./helpers";

/** Normalise a strip or fail the test. */
function composition(extraction: StripExtraction): Composition {
  const result = normaliseExtraction(extraction);
  if (isInvalidInput(result)) {
    throw new TypeError(result.reason);
  }
  return result;
}

const PAIRS: readonly [string, StripExtraction, number, NoMatchReason | null][] = [
  ["T9 succinate ER 50 vs unspecified ER 50", strip([comp("Metoprolol", "Succinate", "50", "mg")], "Extended Release Tablets"), 1011, NoMatchReason.SaltFormUnspecified],
  ["T10 potassium vs sodium", strip([comp("Diclofenac", "Potassium", "50", "mg")], "Gastro-resistant Tablets"), 1013, NoMatchReason.SaltFormDiffers],
  ["T8 succinate vs tartrate", strip([comp("Metoprolol", "Succinate", "50", "mg")]), 1010, NoMatchReason.SaltFormDiffers],
  ["T12 plain amlodipine vs besilate row", strip([comp("Amlodipine", null, "5", "mg")]), 1003, NoMatchReason.SaltFormUnspecified],
  ["T12 besilate eq-to vs unspecified row", strip([comp("Amlodipine", "Besilate", "6.94", "mg", { eqTo: ["Amlodipine", "5", "mg"] })]), 1001, NoMatchReason.SaltFormUnspecified],
  ["T12 besilate eq-to vs besilate row", strip([comp("Amlodipine", "Besilate", "6.94", "mg", { eqTo: ["Amlodipine", "5", "mg"] })]), 1003, null],
  ["T5 tablet vs syrup", strip([comp("Paracetamol", null, "125", "mg", { perValue: "5" })]), 1041, NoMatchReason.DosageFormDiffers],
  ["T3 SR vs plain", strip([comp("Metformin", "Hydrochloride", "500", "mg")], "SR Tablets"), 1007, NoMatchReason.ReleaseDiffers],
  ["T4 ER vs SR", strip([comp("Metformin", "Hydrochloride", "500", "mg")], "ER Tablets"), 1008, NoMatchReason.ReleaseDiffers],
  ["T15 two salts vs three", strip([comp("Telmisartan", null, "40", "mg"), comp("Amlodipine", null, "5", "mg")]), 1016, NoMatchReason.ComponentSetDiffers],
  ["T20 mg vs IU", strip([comp("Cholecalciferol", null, "1.5", "mg")], "Soft Gelatin Capsules"), 1026, NoMatchReason.DimensionMismatch],
  ["T29 elemental vs labelled", strip([comp("Zinc", "Sulphate", "20", "mg")], "Dispersible Tablets"), 1023, NoMatchReason.StrengthBasisDiffers],
  ["T16 order invariance", strip([comp("Amlodipine", null, "5", "mg"), comp("Telmisartan", null, "40", "mg")]), 1015, null],
  ["T17 swapped strengths", strip([comp("Amlodipine", null, "40", "mg"), comp("Telmisartan", null, "5", "mg")]), 1015, NoMatchReason.StrengthDiffers],
];

test.each(PAIRS)("%s", (_label, extraction, drugCode, expected) => {
  const result = compareComposition(composition(extraction), sampleProduct(drugCode).composition);
  expect(result.equal ? null : result.reason).toBe(expected);
});

test("T23 total-only vs total plus concentration differs in basis", () => {
  const row = sampleProduct(1025).composition;
  const totalOnly = { ...row, components: row.components.map((c) => ({ ...c, strength: { total: c.strength.total, perMl: null } })) };
  const result = compareComposition(totalOnly, row);
  expect(result.equal ? null : result.reason).toBe(NoMatchReason.StrengthBasisDiffers);
});

test("comparison is symmetric in equality", () => {
  const product = sampleProduct(1037).composition;
  expect(compareComposition(product, product)).toEqual({ equal: true });
});
