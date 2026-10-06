/**
 * @file Confirm-screen reading: what is confirmed is exactly what is matched.
 */
import fc from "fast-check";
import { expect, test } from "vitest";
import { deriveExtraction } from "../../demo/derive-extraction";
import { DEMO_GALLERY } from "../../demo/gallery";
import { matchComposition, matchExtraction } from "../match";
import { dosageChoices, dosagePhrase, editComponent, eqToInconsistent, eqToUnusual, readingFromExtraction, readingProblems, readingToComposition, releasePhrase } from "../reading";
import { parsers } from "../normalise-extraction";
import { InvalidInputReason, ReleaseType } from "../types";
import { comp, SAMPLE_INDEX, strip, summary } from "./helpers";

test("every dosage choice and release type round-trips through its phrase", () => {
  for (const c of dosageChoices()) {
    const read = parsers.dosage(dosagePhrase(c.form, c.filmCoated) ?? "");
    expect(parsers.isInvalid(read) ? null : { form: read.phrase.form, filmCoated: read.phrase.filmCoated, release: read.release }).toEqual({ form: c.form, filmCoated: c.filmCoated, release: null });
  }
  for (const release of Object.values(ReleaseType)) {
    expect(parsers.release(releasePhrase(release)) ?? ReleaseType.IR).toBe(release);
  }
});

test("C1: a product-level release is folded into each component, shown and editable", () => {
  const x = { ...strip([comp("Metformin", "Hydrochloride", "500", "mg")]), release_as_printed: "Prolonged release" };
  const { reading, hintFields } = readingFromExtraction(x);
  expect(reading.components[0]?.release).toBe(ReleaseType.PR);
  expect(hintFields).toContain("components.0.release");
  const composition = readingToComposition(reading);
  expect("components" in composition ? composition.components[0]?.release : null).toBe(ReleaseType.PR);
  const edited = readingToComposition(editComponent(reading, 0, { release: ReleaseType.IR }));
  expect("components" in edited ? edited.components[0]?.release : null).toBe(ReleaseType.IR);
});

test("dosage text with release words folds the release into components", () => {
  const { reading } = readingFromExtraction(strip([comp("Metformin", "Hydrochloride", "500", "mg")], "Prolonged-release Tablets"));
  expect(reading.components[0]?.release).toBe(ReleaseType.PR);
  expect(reading.dosage?.form).toBeDefined();
});

const amlo = (): ReturnType<typeof readingFromExtraction>["reading"] =>
  readingFromExtraction(strip([comp("Amlodipine", "Besilate", "6.94", "mg", { eqTo: ["Amlodipine", "5", "mg"] })])).reading;

test("C2: eq.-to is the matched strength and editing it changes the query", () => {
  const before = readingToComposition(amlo());
  const after = readingToComposition(editComponent(amlo(), 0, { eqTo: { molecule: "Amlodipine", value: "10", unit: "mg" }, value: "13.88" }));
  expect(after).not.toEqual(before);
  expect("components" in after ? after.components[0]?.strength.total?.amount : null).toEqual({ num: 10n, den: 1n });
});

test.each([
  ["salt edited without checking eq.-to", { value: "13.88" }, InvalidInputReason.EqToUnchecked],
  ["salt below the eq.-to strength", { value: "4", eqTo: { molecule: "Amlodipine", value: "5", unit: "mg" } }, InvalidInputReason.EqToInconsistent],
])("C2: %s blocks confirmation", (_label, patch, reason) => {
  const r = editComponent(amlo(), 0, patch);
  expect(readingProblems(r).map((p) => p.reason)).toContain(reason);
  expect(readingToComposition(r)).toMatchObject({ status: "INVALID_INPUT", reason });
});

test("removing eq.-to makes the salt strength the matched strength", () => {
  const r = editComponent(amlo(), 0, { eqTo: null });
  expect(readingProblems(r)).toEqual([]);
  const c = readingToComposition(r);
  expect("components" in c ? c.components[0]?.basis : null).toBe("as_labelled");
});

test("an unknown dosage form must be chosen before confirming", () => {
  const { reading, hintFields } = readingFromExtraction(strip([comp("Paracetamol", null, "500", "mg")], "Mystery form"));
  expect(reading.dosage).toBeNull();
  expect(hintFields).toContain("dosage");
  expect(readingToComposition(reading)).toMatchObject({ reason: InvalidInputReason.DosageFormMissing });
});

test("every demo strip gives the same outcome through the reading as through the extraction", () => {
  for (const spec of DEMO_GALLERY) {
    const x = deriveExtraction(spec);
    const viaReading = readingToComposition(readingFromExtraction(x).reading);
    expect(summary("components" in viaReading ? matchComposition(viaReading, SAMPLE_INDEX) : viaReading)).toBe(summary(matchExtraction(x, SAMPLE_INDEX)));
  }
});

test("property: with no product release, the reading path equals the extraction path", () => {
  const molecule = fc.constantFrom("Paracetamol", "Amlodipine", "Metformin", "Atorvastatin", "Glimepiride");
  const release = fc.constantFrom(null, "Sustained Release", "Extended Release");
  fc.assert(fc.property(molecule, fc.integer({ min: 1, max: 1000 }), release, fc.constantFrom("Tablets", "Capsules", "Film coated tablets"), (m, mg, rel, dosage) => {
    const x = strip([comp(m, null, String(mg), "mg", rel === null ? {} : { release: rel })], dosage);
    const viaReading = readingToComposition(readingFromExtraction(x).reading);
    expect(summary("components" in viaReading ? matchComposition(viaReading, SAMPLE_INDEX) : viaReading)).toBe(summary(matchExtraction(x, SAMPLE_INDEX)));
  }), { seed: 42, numRuns: 300 });
});


test("F1: an unusual ratio blocks until the explicit check, on edit and on import", () => {
  const r = editComponent(amlo(), 0, { value: "999", eqTo: { molecule: "Amlodipine", value: "5", unit: "mg" } });
  const c = r.components[0];
  expect(c !== undefined && eqToUnusual(c)).toBe(true);
  expect(readingProblems(r).map((p) => p.reason)).toEqual([InvalidInputReason.EqToUnchecked]);
  expect(readingProblems(editComponent(r, 0, { eqToChecked: true }))).toEqual([]);
  const later = editComponent(editComponent(r, 0, { eqToChecked: true }), 0, { eqTo: { molecule: "Amlodipine", value: "6", unit: "mg" } });
  expect(readingProblems(later).map((p) => p.reason)).toEqual([InvalidInputReason.EqToUnchecked]);
  const plausible = editComponent(r, 0, { value: "6.94", eqTo: { molecule: "Amlodipine", value: "5", unit: "mg" } });
  expect(readingProblems(plausible)).toEqual([]);
  const imported = readingFromExtraction(strip([comp("Amlodipine", "Besilate", "999", "mg", { eqTo: ["Amlodipine", "5", "mg"] })])).reading;
  expect(imported.components[0]?.eqToChecked).toBe(false);
  expect(readingToComposition(imported)).toMatchObject({ status: "INVALID_INPUT", reason: InvalidInputReason.EqToUnchecked });
});

test("calcium gluconate eq. to elemental calcium (about 10.7x) confirms with no hint", () => {
  const { reading } = readingFromExtraction(strip([comp("Calcium", "Gluconate", "1000", "mg", { eqTo: ["Elemental Calcium", "93", "mg"] })]));
  const c = reading.components[0];
  expect(c !== undefined && (eqToUnusual(c) || eqToInconsistent(c))).toBe(false);
  expect(readingProblems(reading)).toEqual([]);
  expect(readingToComposition(reading)).toHaveProperty("components");
});
