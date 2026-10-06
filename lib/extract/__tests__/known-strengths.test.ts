/**
 * @file Catalogue strength hints: mass strengths compare in mg regardless of unit.
 */
import { expect, test } from "vitest";
import { SAMPLE_INDEX } from "../../match/__tests__/helpers";
import { plausibilityHints } from "../extract";
import { decimalText, knownStrengths, strengthLabel } from "../known-strengths";

test.each([
  ["500", "mg", "500 mg"],
  ["0.5", "g", "500 mg"],
  ["2.5", "mg", "2.5 mg"],
  ["0.3", "% w/v", "0.3 % w/v"],
])("strengthLabel(%s, %s) = %s", (value, unit, expected) => {
  expect(strengthLabel(value, unit)).toBe(expected);
});

test("decimalText of terminating and non-terminating fractions", () => {
  expect(decimalText({ num: 5n, den: 2n })).toBe("2.5");
  expect(decimalText({ num: 1n, den: 3n })).toBeNull();
});

test("hints fire only when the catalogue lists the molecule at other strengths", () => {
  const known = knownStrengths(SAMPLE_INDEX);
  const paracetamol = known("acetaminophen");
  expect(paracetamol?.has("500 mg")).toBe(true);
  const base = { is_medicine_pack: true, composition_printed: true, brand_name: null, dosage_form_as_printed: "Tablets", release_as_printed: null, pack_count: null, pack_volume_ml: null, printed_mrp_inr: null, mrp_applies_to: "unknown" as const, unreadable_fields: [] };
  const comp = (value: string, unit: "mg" | "g") => ({ name_as_printed: "Paracetamol", molecule: "Paracetamol", salt_form: null, strength_value: value, strength_unit: unit, per_volume_value: null, per_volume_unit: null, eq_to: null, release_as_printed: null });
  expect(plausibilityHints({ ...base, components: [comp("0.5", "g")] }, known)).toEqual([]);
  expect(plausibilityHints({ ...base, components: [comp("517", "mg")] }, known).map((h) => h.code)).toEqual(["STRENGTH_NOT_IN_CATALOGUE"]);
});
