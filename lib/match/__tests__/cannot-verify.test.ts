/**
 * @file CANNOT_VERIFY: medicines named only in unparsed catalogue rows are reported as
 * "cannot confirm", never as "not in the list", and never with a product.
 */
import fc from "fast-check";
import { expect, test } from "vitest";
import { buildIndex } from "../catalogue-index";
import { resultToLine } from "../cli-format";
import { matchExtraction } from "../match";
import { CATALOGUE_VERSION, loadCatalogue } from "../serialise";
import { DosageForm, type NotParseable, NotParseableReason, ReleaseType } from "../types";
import { isSaltWordMolecule, mentionTokens, unparsedMentionsAll } from "../unverifiable";
import { comp, SAMPLE_PARSED, strip, summary } from "./helpers";

/** A handwritten unparsed row (invented code and price). */
function unparsed(genericName: string, reason: NotParseableReason = NotParseableReason.UnknownDosageForm): NotParseable {
  return { kind: "not_parseable", row: { drugCode: 99001, genericName, groupName: "Test", unitSize: "5 ml", mrp: 50 }, reason, detail: "test" };
}

const INDEX = buildIndex([...SAMPLE_PARSED, unparsed("Natamycin Ophthalmic Suspension 5% w/v"), unparsed("Zeltamide 10mg and Quorinex Sodium 5mg Lozenges"), unparsed("Surgimol Dressing 10 cm", NotParseableReason.SurgicalGroup)]);

test("Natamycin eye drops named only in an unparsed row: CANNOT_VERIFY", () => {
  const result = matchExtraction(strip([comp("Natamycin", null, "5", "% w/v")], "Eye Drops"), INDEX);
  expect(result).toEqual({ status: "CANNOT_VERIFY" });
});

test.each([
  // N1 (fix-7) supersedes the fix-4 rule here: one molecule is named in an unread row, so absence cannot be proved.
  ["only one molecule of a combination appears unparsed: absence not proved", [comp("Zeltamide", null, "10", "mg"), comp("Velmorin", null, "5", "mg")], "CANNOT_VERIFY"],
  ["both molecules appear in the same unparsed row", [comp("Zeltamide", null, "10", "mg"), comp("Quorinex", "Sodium", "5", "mg")], "CANNOT_VERIFY"],
  ["a partial token is not a mention", [comp("Zelta", null, "10", "mg")], "NOT_IN_CATALOGUE"],
  ["surgical rows never count", [comp("Surgimol", null, "10", "mg")], "NOT_IN_CATALOGUE"],
  ["a molecule nowhere in the list", [comp("Vonaprexil", null, "20", "mg")], "NOT_IN_CATALOGUE"],
])("%s", (_label, components, expected) => {
  expect(summary(matchExtraction(strip(components), INDEX))).toBe(expected);
});

test("whole-token runs only; canonical text pipeline applies to the row", () => {
  const tokens = [mentionTokens("Folic Acid IP 5mg Tablets")];
  expect(unparsedMentionsAll(["folic acid"], tokens)).toBe(true);
  expect(unparsedMentionsAll(["acid folic"], tokens)).toBe(false);
  expect(unparsedMentionsAll([], tokens)).toBe(false);
});

test("the CLI line for CANNOT_VERIFY carries no product codes", () => {
  expect(resultToLine("x", { status: "CANNOT_VERIFY" })).toEqual({ id: "x", status: "CANNOT_VERIFY" });
});

test("catalogue.json unparsed_medicines feed the client index", () => {
  const loaded = loadCatalogue({ version: CATALOGUE_VERSION, source_url: "u", fetched_at_utc: "t", snapshot: "s", products: [], unparsed_medicines: ["Natamycin Ophthalmic Suspension 5% w/v"] });
  expect(matchExtraction(strip([comp("Natamycin", null, "5", "% w/v")], "Eye Drops"), loaded.index).status).toBe("CANNOT_VERIFY");
});

const molecule = fc.constantFrom("Natamycin", "Zeltamide", "Quorinex", "Paracetamol", "Amlodipine", "Velmorin", "Metformin");
test("property: CANNOT_VERIFY never carries a product, price or code", () => {
  fc.assert(fc.property(fc.uniqueArray(molecule, { minLength: 1, maxLength: 3 }), fc.integer({ min: 1, max: 900 }), (names, mg) => {
    const result = matchExtraction(strip(names.map((n) => comp(n, null, String(mg), "mg"))), INDEX);
    if (result.status === "CANNOT_VERIFY") {
      expect(Object.keys(result)).toEqual(["status"]);
      expect(Object.keys(resultToLine("p", result)).sort()).toEqual(["id", "status"]);
    }
  }), { seed: 42, numRuns: 300 });
});

const MEFENAMIC_INDEX = buildIndex([...SAMPLE_PARSED, unparsed("Mefenamic Acid Suspension 100mg per 5ml")], [], undefined);

test("R5-M3: parsed rows of another form plus an unread row of the molecule give CANNOT_VERIFY", () => {
  const withParsedTablet = buildIndex([
    ...SAMPLE_PARSED,
    { kind: "parsed", row: { drugCode: 99002, genericName: "Mefenamic Acid Tablets 500mg", groupName: "t", unitSize: "10's", mrp: 20 }, form: "F1", composition: { components: [{ molecule: "mefenamic acid", saltForm: null, strength: { total: { dim: "mass", amount: { num: 500n, den: 1n } }, perMl: null }, release: ReleaseType.IR, basis: "as_labelled" }], dosageForm: DosageForm.Tablet, filmCoated: false, release: ReleaseType.IR } },
    unparsed("Mefenamic Acid Suspension 100mg per 5ml"),
  ]);
  const suspension = strip([comp("Mefenamic Acid", null, "100", "mg", { perValue: "5" })], "Oral Suspension");
  expect(matchExtraction(suspension, withParsedTablet)).toEqual({ status: "CANNOT_VERIFY" });
  expect(summary(matchExtraction(strip([comp("Mefenamic Acid", null, "500", "mg")], "Tablets"), withParsedTablet))).toBe("MATCH:99002");
  expect(summary(matchExtraction(suspension, MEFENAMIC_INDEX))).toBe("CANNOT_VERIFY");
});

test("property: with an unread row naming the molecules, the outcome is MATCH or CANNOT_VERIFY, never NO_SAFE_MATCH or NOT_IN_CATALOGUE", () => {
  const molecules = ["Amlodipine", "Metformin", "Paracetamol", "Atorvastatin", "Glimepiride"];
  const index = buildIndex([...SAMPLE_PARSED, ...molecules.map((m) => unparsed(`${m} Mystery Pack`))]);
  fc.assert(fc.property(fc.constantFrom(...molecules), fc.integer({ min: 1, max: 1000 }), fc.constantFrom("Tablets", "Capsules", "Syrup"), (m, mg, dosage) => {
    const status = matchExtraction(strip([comp(m, null, String(mg), "mg", dosage === "Syrup" ? { perValue: "5" } : {})], dosage), index).status;
    expect(["MATCH", "CANNOT_VERIFY", "INVALID_INPUT"]).toContain(status);
  }), { seed: 42, numRuns: 300 });
});

test.each([
  ["an unread combination with another known molecule is a different product", ["Amlodipine Tablets and Metformin 500mg Mystery"], strip([comp("Amlodipine", null, "7", "mg")]), "NO_SAFE_MATCH"],
  ["an unread liquid cannot be a tablet", ["Amlodipine Oral Suspension 5mg per 5ml"], strip([comp("Amlodipine", null, "7", "mg")]), "NO_SAFE_MATCH"],
  ["an unread liquid word rules out a tablet", ["Amlodipine Suspension 1mg"], strip([comp("Amlodipine", null, "7", "mg")]), "NO_SAFE_MATCH"],
  ["an unread row with no stated form may be the tablet", ["Amlodipine 7mg Mystery Pack"], strip([comp("Amlodipine", null, "7", "mg")]), "CANNOT_VERIFY"],
])("unread-row refinement: %s", (_label, names, extraction, expected) => {
  const index = buildIndex([...SAMPLE_PARSED.filter((r) => r.kind === "parsed"), ...names.map((n) => unparsed(n))]);
  expect(matchExtraction(extraction, index).status).toBe(expected);
});


test.each([
  ["cefotaxime sodium injection (sodium is the salt, not another molecule)", "Cefotaxime Sodium Injection 500 mg", strip([comp("Cefotaxime", "Sodium", "500", "mg", { perValue: "5" })], "Injection")],
  ["hydrocortisone sodium succinate injection", "Hydrocortisone Sodium Succinate Injection 100mg", strip([comp("Hydrocortisone", "Sodium Succinate", "100", "mg", { perValue: "2" })], "Injection")],
])("N1 reviewer case: %s gives CANNOT_VERIFY", (_label, row, extraction) => {
  const sodiumParsed = SAMPLE_PARSED.filter((r) => r.kind === "parsed");
  const index = buildIndex([...sodiumParsed, unparsed(row), unparsed("Sodium Chloride Injection 0.9% w/v"), unparsed("Hydrocortisone Tablets 10mg")]);
  expect(matchExtraction(extraction, index).status).toBe("CANNOT_VERIFY");
});

test("salt and counter-ion words never count as another molecule", () => {
  expect(isSaltWordMolecule("sodium")).toBe(true);
  expect(isSaltWordMolecule("sodium succinate")).toBe(true);
  expect(isSaltWordMolecule("cefotaxime")).toBe(false);
});

test("NOT_IN_CATALOGUE only when no row, read or unread, names any strip molecule", () => {
  expect(matchExtraction(strip([comp("Vonaprexil", null, "20", "mg")]), INDEX).status).toBe("NOT_IN_CATALOGUE");
  expect(matchExtraction(strip([comp("Natamycin", null, "5", "mg")], "Tablets"), INDEX).status).not.toBe("NOT_IN_CATALOGUE");
});
