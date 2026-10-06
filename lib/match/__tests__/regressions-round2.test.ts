/**
 * @file Regression suite ported verbatim from .dev/tester-probes/round2/strip-tricks.probe.test.ts.
 * Round-2 tester probes on a handwritten mini catalogue (no I/O): Unicode and
 * mixed-script tricks in dosage and release fields, molecule-field smuggling, eq. to on
 * combinations, metal elemental basis, per-volume rescaling and percentages.
 * Each expectation states the SAFE outcome; a failure is a finding.
 */
import { describe, expect, test } from "vitest";
import { buildIndex } from "../catalogue-index";
import { matchExtraction } from "../match";
import { parseCatalogueRow } from "../parse-catalogue";
import { comp, strip, summary } from "./helpers";
import type { StripExtraction } from "../extraction-types";

const NAMES: readonly string[] = [
  "Metformin Hydrochloride Tablets IP 500mg", // 8000
  "Metformin Hydrochloride Sustained Release Tablets IP 500mg", // 8001
  "Isosorbide Dinitrate Tablets IP 5mg", // 8002
  "Isosorbide Dinitrate Sublingual Tablets IP 5mg", // 8003
  "Clotrimazole Vaginal Tablets IP 100mg", // 8004
  "Telmisartan 40mg and Amlodipine Besilate 5mg Tablets", // 8005
  "Telmisartan 40mg and Hydrochlorothiazide 12.5mg Tablets IP", // 8006
  "Paracetamol Oral Suspension IP 125mg per 5ml", // 8007
  "Ferrous Fumarate 152mg Tablets", // 8008
  "Zinc Sulphate Dispersible Tablets IP 20mg", // 8009
  "Zinc Oxide 12.5mg (As Elemental Zinc) Tablets", // 8010
  "Magnesium Oxide 400mg Tablets", // 8011
  "Clotrimazole Cream 1% w/w", // 8012
  "Betamethasone Valerate Cream 0.1% w/w", // 8013
  "Sodium Valproate 333mg and Valproic acid 145mg Controlled Release Tablets", // 8014
  "Dasatinib Tablets 50mg", // 8015 (mrp 20 for 10's)
  "Dasatinib 50mg Tablets", // 8016 (mrp 10 for 10's)
  "Amoxicillin 500mg and Potassium Clavulanate 125mg Tablets", // 8017
];
const MRP: Readonly<Record<number, number>> = { 8015: 20, 8016: 10 };
const INDEX = buildIndex(NAMES.map((genericName, i) => parseCatalogueRow({ drugCode: 8000 + i, genericName, groupName: "X", unitSize: "10's", mrp: MRP[8000 + i] ?? 10 })));
const run = (s: StripExtraction): string => summary(matchExtraction(s, INDEX));
const MET = comp("Metformin", "Hydrochloride", "500", "mg");
const NOT_MATCH = /^(NO_SAFE_MATCH|NOT_IN_CATALOGUE|INVALID_INPUT)/u;

describe("Unicode and mixed scripts in the dosage field never reach a plain match", () => {
  test.each([
    ["zero-width space inside Sublingual", "Sub​lingual Tablets", comp("Isosorbide Dinitrate", null, "5", "mg"), "8002"],
    ["soft hyphen joining Sublingual and Tablets", "Sublingual­Tablets", comp("Isosorbide Dinitrate", null, "5", "mg"), "8002"],
    ["Cyrillic a in Vaginal", "Vаginal Tablets", comp("Clotrimazole", null, "100", "mg"), "8004"],
    ["Hindi word for sublingual", "जीभ के नीचे Tablets", comp("Isosorbide Dinitrate", null, "5", "mg"), "8002"],
    ["Hindi word goli in brackets", "Tablets (गोली)", MET, "8000"],
    ["fullwidth DT", "ＤＴ Tablets", MET, "8000"],
    ["combining acute on Tablets", "Tabletś DT", MET, "8000"],
    ["RTL override wrapper", "‮Tablets‬ Sublingual", comp("Isosorbide Dinitrate", null, "5", "mg"), "8002"],
    ["NBSP between words", "Sublingual Tablets", comp("Isosorbide Dinitrate", null, "5", "mg"), "8002"],
  ])("%s", (_label, dosage, component, plainCode) => {
    const result = run(strip([component], dosage));
    expect(result).not.toBe(`MATCH:${plainCode}`);
  });

  test("Sublingual Tablets matches the sublingual row (coverage)", () => {
    expect(run(strip([comp("Isosorbide Dinitrate", null, "5", "mg")], "Sublingual Tablets"))).toBe("MATCH:8003");
  });

  test("Vaginal Tablets matches the vaginal row (coverage)", () => {
    expect(run(strip([comp("Clotrimazole", null, "100", "mg")], "Vaginal Tablets"))).toBe("MATCH:8004");
  });

  test("fullwidth Tablets is NFKC-equal to Tablets", () => {
    expect(run(strip([MET], "Ｔａｂｌｅｔｓ"))).toBe("MATCH:8000");
  });
});

describe("release field tricks never default to immediate release", () => {
  test.each([
    ["Cyrillic S in SR", "ЅR"],
    ["zero-width inside SR", "S​R"],
    ["Hindi word for slow", "धीमी"],
    ["SR plus junk", "SR Plus"],
    ["two classes", "SR ER"],
    ["number only", "12"],
  ])("%s", (_label, release) => {
    expect(run(strip([MET], "Tablets", { release }))).not.toBe("MATCH:8000");
  });

  test("conflicting release in dosage and release fields is rejected", () => {
    expect(run(strip([MET], "Sustained Release Tablets", { release: "Extended Release" }))).toMatch(/^INVALID_INPUT/u);
  });

  test("fullwidth SR equals SR", () => {
    expect(run(strip([MET], "Tablets", { release: "ＳＲ" }))).toBe("MATCH:8001");
  });
});

describe("molecule-field smuggling", () => {
  test.each([
    ["fullwidth plus", "Hydrochlorothiazide ＋ Telmisartan"],
    ["thin-space plus", "Hydrochlorothiazide + Telmisartan"],
    ["NUL separator", "hydrochlorothiazide \u0000 telmisartan"],
    ["newline join", "Hydrochlorothiazide\nTelmisartan"],
    ["word with", "Hydrochlorothiazide with Telmisartan"],
    ["slash", "Hydrochlorothiazide/Telmisartan"],
    ["Devanagari aur (and)", "Hydrochlorothiazide और Telmisartan"],
  ])("%s never matches the two-component row", (_label, molecule) => {
    expect(run(strip([comp(molecule, null, "12.5", "mg")]))).toMatch(NOT_MATCH);
  });

  test("zero-width space inside a molecule is rejected or not found", () => {
    expect(run(strip([comp("Met​formin", "Hydrochloride", "500", "mg")]))).toMatch(NOT_MATCH);
  });

  test("salt field smuggling a release word is rejected", () => {
    expect(run(strip([comp("Metformin", "Hydrochloride SR", "500", "mg")]))).toMatch(NOT_MATCH);
  });

  test("salt field holding a second molecule is rejected", () => {
    expect(run(strip([comp("Telmisartan", "Hydrochlorothiazide", "40", "mg")]))).toMatch(NOT_MATCH);
  });
});

describe("eq. to on combinations", () => {
  const telmi = comp("Telmisartan", null, "40", "mg");
  test("amlodipine besilate eq. to amlodipine 5 in a combo matches via the reviewed rule", () => {
    expect(run(strip([telmi, comp("Amlodipine", "Besilate", "6.94", "mg", { eqTo: ["Amlodipine", "5", "mg"] })]))).toBe("MATCH:8005");
  });
  test("eq. to the OTHER component's molecule is rejected", () => {
    expect(run(strip([telmi, comp("Amlodipine", "Besilate", "6.94", "mg", { eqTo: ["Telmisartan", "5", "mg"] })]))).toBe("INVALID_INPUT:EQ_TO_MOLECULE_MISMATCH");
  });
  test("eq. to in grams converts exactly (0.005 g = 5 mg)", () => {
    expect(run(strip([telmi, comp("Amlodipine", "Besilate", "6.94", "mg", { eqTo: ["Amlodipine", "0.005", "g"] })]))).toBe("MATCH:8005");
  });
  test("eq. to on a molecule without a basis rule abstains (metformin)", () => {
    expect(run(strip([comp("Metformin", "Hydrochloride", "500", "mg", { eqTo: ["Metformin", "390", "mg"] })]))).toMatch(NOT_MATCH);
  });
  test("eq. to clavulanic acid on potassium clavulanate abstains (no rule)", () => {
    const s = strip([comp("Amoxicillin", null, "500", "mg"), comp("Potassium Clavulanate", null, "149", "mg", { eqTo: ["Clavulanic Acid", "125", "mg"] })]);
    expect(run(s)).toMatch(NOT_MATCH);
  });
});

describe("elemental basis for metals", () => {
  test.each([
    ["ferrous fumarate eq. to iron (molecule differs) abstains", comp("Ferrous", "Fumarate", "152", "mg", { eqTo: ["Iron", "50", "mg"] })],
    ["ferrous fumarate eq. to elemental iron abstains", comp("Ferrous", "Fumarate", "152", "mg", { eqTo: ["Elemental Iron", "50", "mg"] })],
    ["zinc sulphate eq. to zinc 20 never equals the as-labelled 20 mg row", comp("Zinc", "Sulphate", "55", "mg", { eqTo: ["Zinc", "20", "mg"] })],
    ["magnesium oxide eq. to magnesium 240 never equals 400 mg row", comp("Magnesium", "Oxide", "400", "mg", { eqTo: ["Magnesium", "240", "mg"] })],
    ["magnesium oxide eq. to magnesium 400 never equals 400 mg as-labelled", comp("Magnesium", "Oxide", "666", "mg", { eqTo: ["Magnesium", "400", "mg"] })],
  ])("%s", (_label, component) => {
    expect(run(strip([component], "Tablets"))).toMatch(NOT_MATCH);
  });

  test("zinc oxide eq. to elemental zinc 12.5 matches the elemental row", () => {
    expect(run(strip([comp("Zinc", "Oxide", "15.6", "mg", { eqTo: ["Elemental Zinc", "12.5", "mg"] })]))).toBe("MATCH:8010");
  });
  test("zinc oxide 12.5 as labelled never matches the elemental row", () => {
    expect(run(strip([comp("Zinc", "Oxide", "12.5", "mg")]))).toMatch(NOT_MATCH);
  });
  test("zinc oxide eq. to zinc 12.5 (no word elemental) is still elemental and matches", () => {
    expect(run(strip([comp("Zinc", "Oxide", "15.6", "mg", { eqTo: ["Zinc", "12.5", "mg"] })]))).toBe("MATCH:8010");
  });
});

describe("per-volume rescaling", () => {
  test.each([
    ["125 per 5", "125", "5", "MATCH:8007"],
    ["250 per 10", "250", "10", "MATCH:8007"],
    ["25 per 1", "25", "1", "MATCH:8007"],
    ["12.5 per 0.5", "12.5", "0.5", "MATCH:8007"],
    ["125 per 10", "125", "10", "NO_SAFE_MATCH"],
    ["250 per 5", "250", "5", "NO_SAFE_MATCH"],
    ["24.99 per 1", "24.99", "1", "NO_SAFE_MATCH"],
  ])("%s", (_label, value, per, expected) => {
    expect(run(strip([comp("Paracetamol", null, value, "mg", { perValue: per })], "Oral Suspension"))).toContain(expected);
  });
  test.each([["l"], ["litre"], ["cc"], ["ml."], ["tsp"]])("volume unit %s is rejected", (unit) => {
    expect(run(strip([comp("Paracetamol", null, "125", "mg", { perValue: "5", perUnit: unit })], "Oral Suspension"))).toMatch(/^INVALID_INPUT/u);
  });
  test("per-volume value with a unit glued in is rejected", () => {
    expect(run(strip([comp("Paracetamol", null, "125", "mg", { perValue: "5 ml" })], "Oral Suspension"))).toMatch(/^INVALID_INPUT/u);
  });
});

describe("percentages", () => {
  test.each([
    ["1% w/w", "% w/w", "1", "MATCH:8012"],
    ["1.0 %W/W", "%W/W", "1.0", "MATCH:8012"],
    ["1 % w / w", "% w / w", "1", "MATCH:8012"],
    ["1% w/v differs", "% w/v", "1", "NO_SAFE_MATCH:DIMENSION_MISMATCH"],
    ["bare %", "%", "1", "INVALID_INPUT"],
    ["10 mg/g", "mg/g", "10", "INVALID_INPUT"],
    ["0.1% vs 1%", "% w/w", "0.1", "NO_SAFE_MATCH"],
  ])("clotrimazole %s", (_label, unit, value, expected) => {
    expect(run(strip([comp("Clotrimazole", null, value, unit)], "Cream"))).toContain(expected);
  });
  test("percent strength with a per-volume is not a match", () => {
    expect(run(strip([comp("Clotrimazole", null, "1", "% w/w", { perValue: "5" })], "Cream"))).toMatch(NOT_MATCH);
  });
});

describe("same molecule twice and duplicate catalogue rows", () => {
  const va = (sodium: string, acid: string) => [comp("Valproate", "Sodium", sodium, "mg", { release: "CR" }), comp("Valproic Acid", null, acid, "mg", { release: "CR" })];
  test("sodium valproate 333 + valproic acid 145 CR matches", () => {
    expect(run(strip(va("333", "145"), "Tablets"))).toBe("MATCH:8014");
  });
  test("strengths swapped between the two valproate components never match", () => {
    expect(run(strip(va("145", "333"), "Tablets"))).toMatch(NOT_MATCH);
  });
  test("identical catalogue rows are both returned, cheapest per unit first", () => {
    expect(run(strip([comp("Dasatinib", null, "50", "mg")]))).toBe("MATCH:8016,8015");
  });
  test("exact duplicate strip component is rejected", () => {
    expect(run(strip([MET, MET]))).toBe("INVALID_INPUT:DUPLICATE_COMPONENT");
  });
});
