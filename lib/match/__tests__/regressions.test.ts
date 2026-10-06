/**
 * @file Regression suite ported verbatim from the tester's adversarial probes
 * (.dev/tester-probes/matcher.probe.test.ts, 46 cases) against a handwritten mini
 * catalogue. Every expectation states the SAFE outcome. Do not weaken.
 */
import { describe, expect, test } from "vitest";
import { buildIndex } from "../catalogue-index";
import { matchExtraction } from "../match";
import { parseCatalogueRow } from "../parse-catalogue";
import { comp, strip, summary } from "./helpers";
import type { StripExtraction } from "../extraction-types";

const NAMES: readonly string[] = [
  "Metformin Hydrochloride Tablets IP 500mg", // 7000
  "Metformin Hydrochloride Prolonged release Tablets IP 500mg", // 7001
  "Metformin Hydrochloride Sustained Release Tablets IP 500mg", // 7002
  "Amlodipine Tablets IP 5mg", // 7003
  "S-Amlodipine Tablets 2.5mg", // 7004
  "Amlodipine Besilate 5mg Tablet", // 7005
  "Telmisartan 40mg + Hydrochlorothiazide 12.5mg Tablets", // 7006
  "Telmisartan 40mg + Hydrochlorothiazide 6.25mg Tablets", // 7007
  "Paracetamol Oral Suspension IP 125mg/5ml", // 7008
  "Cefixime Tablets 100mg", // 7009
  "Calcium Carbonate 500mg, Calcitriol 0.25mcg and Zinc 7.5mg Capsules", // 7010
  "Diclofenac Sodium 50mg Tablets", // 7011
  "Isosorbide Dinitrate Tablets IP 5mg", // 7012
  "Clotrimazole Tablets 100mg", // 7013 (invented plain row to expose route collision)
  "Ondansetron Tablets IP 4mg", // 7014
  "Cafe 5mg and Café 10mg Tablets", // 7015 (invented look-alike molecules)
];
const INDEX = buildIndex(NAMES.map((genericName, i) => parseCatalogueRow({ drugCode: 7000 + i, genericName, groupName: "X", unitSize: "10's", mrp: 10 })));
const run = (s: StripExtraction): string => summary(matchExtraction(s, INDEX));
const MET = (value: string, unit: string) => comp("Metformin", "Hydrochloride", value, unit);

describe("strength spellings", () => {
  test.each([
    ["0.5 gm", MET("0.5", "gm"), "MATCH:7000"],
    ["500 MG", MET("500", "MG"), "MATCH:7000"],
    ["500.0 mg", MET("500.0", "mg"), "MATCH:7000"],
    ["1,000 mg rejected", MET("1,000", "mg"), "INVALID_INPUT:INVALID_STRENGTH"],
    ["NaN", MET("NaN", "mg"), "INVALID_INPUT:INVALID_STRENGTH"],
    ["Infinity", MET("Infinity", "mg"), "INVALID_INPUT:INVALID_STRENGTH"],
    ["-500", MET("-500", "mg"), "INVALID_INPUT:INVALID_STRENGTH"],
    ["0", MET("0", "mg"), "INVALID_INPUT:INVALID_STRENGTH"],
    ["5e2", MET("5e2", "mg"), "INVALID_INPUT:INVALID_STRENGTH"],
    ["fullwidth digits", MET("５００", "mg"), "INVALID_INPUT:INVALID_STRENGTH"],
    ["Devanagari digits", MET("५००", "mg"), "INVALID_INPUT:INVALID_STRENGTH"],
    ["Cyrillic m in unit", MET("500", "мg"), "INVALID_INPUT:UNKNOWN_UNIT"],
  ])("%s", (_label, component, expected) => {
    expect(run(strip([component]))).toBe(expected);
  });
});

describe("release and dosage-form spellings never cross classes", () => {
  test.each([
    ["XR strip never equals PR or SR catalogue", "XR", "Tablets", "NO_SAFE_MATCH"],
    ["PR strip equals PR", "PR", "Tablets", "MATCH:7001"],
    ["SR strip equals SR", "SR", "Tablets", "MATCH:7002"],
  ])("%s", (_label, release, dosage, expected) => {
    expect(run(strip([MET("500", "mg")], dosage, { release }))).toContain(expected);
  });

  test.each([
    ["Tablets IP", "MATCH:7000"],
    ["TABLET", "MATCH:7000"],
    ["Film coated tablets", "NO_SAFE_MATCH:DOSAGE_FORM_DIFFERS"],
  ])("metformin dosage %s", (dosage, expected) => {
    expect(run(strip([MET("500", "mg")], dosage))).toBe(expected);
  });

  test.each([
    ["DT Tablets", comp("Cefixime", null, "100", "mg")],
    ["Dispersible Tabs", comp("Cefixime", null, "100", "mg")],
    ["Sublingual Tablets", comp("Isosorbide Dinitrate", null, "5", "mg")],
    ["Vaginal Tablets", comp("Clotrimazole", null, "100", "mg")],
    ["MD Tablets", comp("Ondansetron", null, "4", "mg")],
    ["ODT Tablets", comp("Ondansetron", null, "4", "mg")],
    ["Tablets for vaginal use", comp("Clotrimazole", null, "100", "mg")],
  ])("unknown dosage modifier %s must not match a plain tablet", (dosage, component) => {
    expect(run(strip([component], dosage))).not.toMatch(/^MATCH/u);
  });
});

describe("molecule look-alikes", () => {
  test.each([
    ["Amlodipine 2.5 never matches S-Amlodipine 2.5", comp("Amlodipine", null, "2.5", "mg"), /^(NO_SAFE_MATCH|NOT_IN)/u],
    ["Levamlodipine never matches S-Amlodipine (distinct name, abstain)", comp("Levamlodipine", null, "2.5", "mg"), /^(NO_SAFE_MATCH|NOT_IN)/u],
    ["Cyrillic S in S-Amlodipine", comp("Ѕ-Amlodipine", null, "2.5", "mg"), /^(NO_SAFE_MATCH|NOT_IN)/u],
    ["Cyrillic e in Metformin", comp("Mеtformin", "Hydrochloride", "500", "mg"), /^(NO_SAFE_MATCH|NOT_IN)/u],
    ["very long molecule", comp("Metformin ".repeat(5000), "Hydrochloride", "500", "mg"), /^(NO_SAFE_MATCH|NOT_IN)/u],
  ])("%s", (_label, component, expected) => {
    expect(run(strip([component]))).toMatch(expected);
  });

  test("HCl abbreviation is recognised as hydrochloride (coverage, not safety)", () => {
    expect(run(strip([comp("Metformin", "HCl", "500", "mg")]))).toBe("MATCH:7000");
  });
});

describe("combinations", () => {
  test.each([
    ["HCTZ 62.5 vs 6.25 decimal slip", "62.5", "NO_SAFE_MATCH"],
    ["HCTZ 6.25 exact", "6.25", "MATCH:7007"],
  ])("%s", (_label, hctz, expected) => {
    expect(run(strip([comp("Telmisartan", null, "40", "mg"), comp("Hydrochlorothiazide", null, hctz, "mg")]))).toContain(expected);
  });

  test("duplicate component in strip is not a match", () => {
    expect(run(strip([MET("500", "mg"), MET("500", "mg")]))).not.toMatch(/^MATCH/u);
  });

  test("one component whose molecule text contains ' + ' never matches a two-component product", () => {
    const single = comp("Hydrochlorothiazide + Telmisartan", null, "12.5", "mg");
    expect(run(strip([single]))).not.toMatch(/^MATCH/u);
  });

  test("strengths swapped between look-alike molecules never match (collation pairing)", () => {
    const swapped = [comp("Cafe", null, "10", "mg"), comp("Café", null, "5", "mg")];
    expect(run(strip(swapped))).not.toMatch(/^MATCH/u);
  });
});

describe("suspensions per 5 ml vs per 10 ml", () => {
  test.each([
    ["250 mg per 10 ml equals 125 mg per 5 ml", "250", "10", "MATCH:7008"],
    ["250 mg per 5 ml differs", "250", "5", "NO_SAFE_MATCH"],
    ["per 0 ml invalid", "125", "0", "INVALID_INPUT"],
  ])("%s", (_label, value, per, expected) => {
    expect(run(strip([comp("Paracetamol", null, value, "mg", { perValue: per })], "Oral Suspension"))).toContain(expected);
  });
});

describe("eq. to and elemental basis", () => {
  const others = [comp("Calcitriol", null, "0.25", "mcg"), comp("Zinc", null, "7.5", "mg")];
  test("a 1250 mg carbonate strip (eq. to 500 mg calcium) and a 500 mg carbonate strip cannot both match one row", () => {
    const asLabelled = run(strip([comp("Calcium", "Carbonate", "500", "mg"), ...others], "Capsules"));
    const eqTo = run(strip([comp("Calcium", "Carbonate", "1250", "mg", { eqTo: ["Calcium", "500", "mg"] }), ...others], "Capsules"));
    expect([asLabelled, eqTo].filter((s) => s.startsWith("MATCH")).length).toBeLessThanOrEqual(1);
  });

  test("eq. to a different molecule is rejected", () => {
    const result = run(strip([comp("Amlodipine", "Besilate", "6.94", "mg", { eqTo: ["S-Amlodipine", "5", "mg"] })]));
    expect(result).toBe("INVALID_INPUT:EQ_TO_MOLECULE_MISMATCH");
  });
});

describe("empty and malformed input", () => {
  test.each([
    ["empty molecule", strip([comp("", null, "500", "mg")]), /^INVALID_INPUT/u],
    ["whitespace molecule", strip([comp("   ", null, "500", "mg")]), /^INVALID_INPUT/u],
    ["empty dosage", strip([MET("500", "mg")], ""), /^INVALID_INPUT/u],
    ["no components", strip([]), /^INVALID_INPUT/u],
    ["not a medicine", strip([MET("500", "mg")], "Tablets", { medicine: false }), /^INVALID_INPUT/u],
  ])("%s", (_label, extraction, expected) => {
    expect(run(extraction)).toMatch(expected);
  });
});
