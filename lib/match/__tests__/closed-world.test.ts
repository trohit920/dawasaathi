/**
 * @file Closed-world rules: unknown words abstain, multi-ingredient molecule text is
 * rejected, strength bases are equal only by identity or an explicit reviewed rule.
 */
import { expect, test } from "vitest";
import { basisEqual } from "../compare";
import { nameProblem } from "../name-guard";
import { isInvalidInput, normaliseExtraction } from "../normalise-extraction";
import { ReleaseType, type Component } from "../types";
import { parseSummary } from "./describe";
import { comp, strip } from "./helpers";

test.each([
  ["metformin", null],
  ["s-amlodipine", null],
  ["vitamin d3", null],
  ["l-ornithine l-aspartate", null],
  ["clotrimazole vaginal", "vaginal"],
  ["vancomycin hydrochloride for intravenous", "for"],
  ["acetaminophen paediatric", "paediatric"],
  ["esomeprazole gastro-resistance", "gastro-resistance"],
  ["chewable- tablet", "chewable-"],
])("nameProblem(%j) flags %j", (name, token) => {
  expect(nameProblem(name)?.token ?? null).toBe(token);
});

test.each([
  ["Sublingual Tablets", "sublingual_tablet"],
  ["Vaginal Tablets", "vaginal_tablet"],
  ["Dusting Powder", "dusting_powder"],
  ["Powder for Inhalation", "inhalation_powder"],
  ["Ophthalmic Ointment", "eye_ointment"],
  ["Sustained Release Tablets IP", "tablet"],
])("strip dosage %j -> %s", (dosage, form) => {
  const result = normaliseExtraction(strip([comp("Isosorbide Dinitrate", null, "5", "mg")], dosage));
  expect(isInvalidInput(result) ? result.reason : result.dosageForm).toBe(form);
});

test.each(["DT Tablets", "MD Tablets", "ODT Tablets", "Chewable-tablets", "Sugar coated tablets", "Tablets for vaginal use", "Dispersible Tabs", "Tablets and Capsules", "Gel Tablets"])(
  "strip dosage with unknown words %j is INVALID_INPUT",
  (dosage) => {
    const result = normaliseExtraction(strip([comp("Cefixime", null, "100", "mg")], dosage));
    expect(isInvalidInput(result) ? result.reason : "accepted").toMatch(/^UNKNOWN_(DOSAGE_FORM|RELEASE)$/u);
  },
);

test.each([
  ["Extended release xyz", "UNKNOWN_RELEASE"],
  ["SR and ER", "UNKNOWN_RELEASE"],
])("strip release text %j is rejected", (release, reason) => {
  const result = normaliseExtraction(strip([comp("Metformin", null, "500", "mg")], "Tablets", { release }));
  expect(isInvalidInput(result) ? result.reason : "accepted").toBe(reason);
});

test.each([
  ["Telmisartan + Amlodipine", null],
  ["Telmisartan and Amlodipine", null],
  ["Telmisartan, Amlodipine", null],
  ["Telmisartan/Amlodipine", null],
  ["Telmisartan 40 mg", null],
  ["Metformin", "Hydrochloride Sustained"],
  ["Metformin", "Xyzate"],
])("strip molecule %j with salt %j is INVALID_INPUT", (molecule, salt) => {
  const result = normaliseExtraction(strip([comp(molecule, salt, "40", "mg")]));
  expect(isInvalidInput(result)).toBe(true);
});

const base = (basis: Component["basis"], molecule = "amlodipine", saltForm: string | null = "besilate"): Component => ({
  molecule, saltForm, basis, release: ReleaseType.IR, strength: { total: { dim: "mass", amount: { num: 5n, den: 1n } }, perMl: null },
});

test.each([
  ["identical as_labelled", base("as_labelled"), base("as_labelled"), true],
  ["identical elemental", base("elemental", "zinc", "sulfate"), base("elemental", "zinc", "sulfate"), true],
  ["base_eq vs as_labelled with reviewed rule", base("base_eq"), base("as_labelled"), true],
  ["base_eq vs as_labelled without rule", base("base_eq", "diclofenac", "sodium"), base("as_labelled", "diclofenac", "sodium"), false],
  ["elemental vs as_labelled never", base("elemental", "calcium", "carbonate"), base("as_labelled", "calcium", "carbonate"), false],
  ["elemental vs base_eq never", base("elemental"), base("base_eq"), false],
])("basisEqual: %s", (_label, query, candidate, expected) => {
  expect(basisEqual(query, candidate)).toBe(expected);
});

test("eq. to a metal molecule is elemental, never base_eq", () => {
  const result = normaliseExtraction(strip([comp("Calcium", "Carbonate", "1250", "mg", { eqTo: ["Calcium", "500", "mg"] })]));
  expect(isInvalidInput(result) ? result.reason : result.components[0]?.basis).toBe("elemental");
});

test.each([
  ["Clotrimazole Vaginal Tablets IP 100mg", ":: vaginal_tablet"],
  ["Esomeprazole Gastro-Resistance Tablets IP 20mg", "|DR_GR|"],
  ["Paracetamol 125mg and Sodium Citrate 60mg Syrup in Flavour base", "NP:TRAILING_TEXT"],
  ["Vitamin B12 15mcg with Zinc Capsules", "NP:TRAILING_TEXT"],
  ["Mannitol Intravenous Infusion IP 20% w/v", "NP:NON_MOLECULE_WORD"],
  ["Glimepiride 2mg and Metformin 500mg and Tablets", "NP:TRAILING_TEXT"],
  ["L- Carnitine 500mg Tablets", "l-carnitine|"],
  ["Pepsin (12.50g) + Alpha-amylase (18.75mg) Capsules", "NP:IMPLAUSIBLE_STRENGTH"],
  ["Metformin HCl Tablets 500mg", "metformin|hydrochloride|"],
])("catalogue %j -> contains %j", (name, fragment) => {
  expect(parseSummary(name)).toContain(fragment);
});

test.each([
  ["Ondansetron Orally Disintegrating Tablets 8mg", ":: orally_disintegrating"],
  ["Ondansetron 8mg Oral Disintegrating Strips", ":: orally_disintegrating_film"],
  ["Azithromycin Oral Suspension IP 200 mg", "NP:VOLUME_BASIS_MISSING"],
  ["Ceftriaxone Injection IP 1g", "NP:VOLUME_BASIS_MISSING"],
  ["Amoxicillin Oral Suspension IP 125mg per 5ml", "|-|25mg|"],
  ["Dextrose Injection IP 25% w/v", "25percent_wv"],
  ["Calcium Dobesilate Capsules 500mg", "dobesilate|calcium|"],
  ["Calcium Dobesilate Monohydrate Capsules 500mg", "dobesilate|calcium monohydrate|"],
])("fix-2 catalogue %j -> contains %j", (name, fragment) => {
  expect(parseSummary(name)).toContain(fragment);
});

test.each([
  ["Orally Disintegrating Tablets", "orally_disintegrating"],
  ["Oral Disintegrating Strips", "orally_disintegrating_film"],
])("fix-2 strip dosage %j -> %s (tablet and film are distinct)", (dosage, form) => {
  const result = normaliseExtraction(strip([comp("Ondansetron", null, "8", "mg")], dosage));
  expect(isInvalidInput(result) ? result.reason : result.dosageForm).toBe(form);
});

test.each(["Oral Suspension", "Syrup", "Injection", "Oral Drops", "Eye Drops"])("fix-2 strip %s with a total but no per-volume is INVALID_INPUT", (dosage) => {
  const result = normaliseExtraction(strip([comp("Azithromycin", null, "200", "mg")], dosage));
  expect(isInvalidInput(result) ? result.reason : "accepted").toBe("VOLUME_BASIS_MISSING");
});
