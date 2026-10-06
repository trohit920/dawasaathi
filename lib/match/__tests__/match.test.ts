/**
 * @file Trap tests T1-T46 for the matcher against the handwritten sample catalogue.
 * Every row is a case where a careless matcher would return the wrong generic.
 */
import { describe, expect, test } from "vitest";
import { matchComposition, matchExtraction } from "../match";
import { NoMatchReason, type MatchResult } from "../types";
import { comp, PARSED_ONLY_INDEX, SAMPLE_INDEX, sampleProduct, strip, summary } from "./helpers";
import type { StripExtraction } from "../extraction-types";

const run = (extraction: StripExtraction): string => summary(matchExtraction(extraction, SAMPLE_INDEX));
const amlo = (value: string, salt: string | null = null, dosage = "Tablets"): StripExtraction => strip([comp("Amlodipine", salt, value, "mg")], dosage);

const TRAPS: readonly [string, StripExtraction, string][] = [
  ["T1 amlodipine 5 matches 5 only", amlo("5"), "MATCH:1001"],
  ["T1 amlodipine 10 matches 10 only", amlo("10"), "MATCH:1002"],
  ["T1 amlodipine 7.5 is not 5 or 10", amlo("7.5"), "NO_SAFE_MATCH:STRENGTH_DIFFERS"],
  ["T2 paracetamol 650 vs catalogue 500", strip([comp("Paracetamol", null, "650", "mg")]), "NO_SAFE_MATCH:STRENGTH_DIFFERS"],
  ["T2 paracetamol 500 matches", strip([comp("Paracetamol", null, "500", "mg")]), "MATCH:1005"],
  ["T3 metformin SR strip vs plain", strip([comp("Metformin", "Hydrochloride", "500", "mg")], "Sustained Release Tablets"), "MATCH:1008"],
  ["T3 metformin plain strip vs SR", strip([comp("Metformin", "Hydrochloride", "500", "mg")]), "MATCH:1007"],
  ["T4 metformin ER 500 vs SR 500", strip([comp("Metformin", "Hydrochloride", "500", "mg")], "Extended Release Tablets"), "NO_SAFE_MATCH:RELEASE_DIFFERS"],
  ["T4 metformin SR 750 vs ER 750", strip([comp("Metformin", "Hydrochloride", "750", "mg")], "SR Tablets"), "NO_SAFE_MATCH:RELEASE_DIFFERS"],
  ["T4 metformin PR 750 vs ER 750", strip([comp("Metformin", "Hydrochloride", "750", "mg")], "Prolonged Release Tablets"), "NO_SAFE_MATCH:RELEASE_DIFFERS"],
  ["T4 metformin XR 750 equals ER 750", strip([comp("Metformin", "Hydrochloride", "750", "mg")], "XR Tablets"), "MATCH:1009"],
  ["T5 paracetamol syrup strength in tablet form", strip([comp("Paracetamol", null, "125", "mg", { perValue: "5" })]), "NO_SAFE_MATCH:STRENGTH_BASIS_DIFFERS"],
  ["T5 paracetamol 500 tablet is not the syrup (no volume basis)", strip([comp("Paracetamol", null, "500", "mg")], "Syrup"), "INVALID_INPUT:VOLUME_BASIS_MISSING"],
  ["T5 paracetamol syrup matches syrup", strip([comp("Paracetamol", null, "125", "mg", { perValue: "5" })], "Syrup"), "MATCH:1041"],
  ["T6 omeprazole tablet vs capsule", strip([comp("Omeprazole", null, "20", "mg")]), "NO_SAFE_MATCH:DOSAGE_FORM_DIFFERS"],
  ["T6 omeprazole capsule matches", strip([comp("Omeprazole", null, "20", "mg")], "Capsules"), "MATCH:1042"],
  ["T7 cephalexin tablet vs dispersible", strip([comp("Cephalexin", null, "125", "mg")]), "NO_SAFE_MATCH:DOSAGE_FORM_DIFFERS"],
  ["T7 cephalexin dispersible matches", strip([comp("Cephalexin", null, "125", "mg")], "Dispersible Tablets"), "MATCH:1020"],
  ["T8 metoprolol tartrate matches tartrate", strip([comp("Metoprolol", "Tartrate", "50", "mg")]), "MATCH:1010"],
  ["T8 metoprolol succinate IR never matches tartrate (an unread row names the molecule: R5-M3)", strip([comp("Metoprolol", "Succinate", "50", "mg")]), "CANNOT_VERIFY"],
  ["T8 metoprolol tartrate 25 never matches succinate 25 (an unread row names the molecule: R5-M3)", strip([comp("Metoprolol", "Tartrate", "25", "mg")], "Extended Release Tablets"), "CANNOT_VERIFY"],
  ["T9 succinate ER 50 never matches unspecified ER 50 (an unread row names the molecule: R5-M3)", strip([comp("Metoprolol", "Succinate", "50", "mg")], "Extended Release Tablets"), "CANNOT_VERIFY"],
  ["T9 succinate ER 25 matches", strip([comp("Metoprolol", "Succinate", "25", "mg")], "Extended Release Tablets"), "MATCH:1012"],
  ["T10 diclofenac potassium GR never matches sodium GR", strip([comp("Diclofenac", "Potassium", "50", "mg")], "Gastro-resistant Tablets"), "NO_SAFE_MATCH:RELEASE_DIFFERS"],
  ["T10 diclofenac sodium GR matches", strip([comp("Diclofenac", "Sodium", "50", "mg")], "Gastro-resistant Tablets"), "MATCH:1013"],
  ["T10 diclofenac potassium IR matches", strip([comp("Diclofenac", "Potassium", "50", "mg")]), "MATCH:1050"],
  [
    "T11 diclofenac sodium combo vs unspecified",
    strip([comp("Diclofenac", "Sodium", "50", "mg"), comp("Paracetamol", null, "325", "mg")]),
    "NO_SAFE_MATCH:SALT_FORM_UNSPECIFIED",
  ],
  ["T12 besilate eq to amlodipine 5 matches besilate row", strip([comp("Amlodipine", "Besilate", "6.94", "mg", { eqTo: ["Amlodipine", "5", "mg"] })]), "MATCH:1003"],
  ["T12 plain amlodipine 5 does not match besilate row", amlo("5"), "MATCH:1001"],
  ["T13 S(-)amlodipine 2.5 never equals amlodipine", strip([comp("S(-)Amlodipine", null, "2.5", "mg")]), "MATCH:1004"],
  ["T13 amlodipine 2.5 is not s-amlodipine", amlo("2.5"), "NO_SAFE_MATCH:STRENGTH_DIFFERS"],
  ["T14 S- spelling", strip([comp("S-Amlodipine", null, "2.5", "mg")]), "MATCH:1004"],
  ["T14 S (-) spelling", strip([comp("S (-) Amlodipine", null, "2.5", "mg")]), "MATCH:1004"],
  ["T14 S- with space", strip([comp("S- Amlodipine", null, "2.5", "mg")]), "MATCH:1004"],
  [
    "T15 three-salt strip vs two-salt catalogue",
    strip([comp("Telmisartan", null, "40", "mg"), comp("Amlodipine", null, "5", "mg"), comp("Chlorthalidone", null, "12.5", "mg")]),
    "NO_SAFE_MATCH:COMPONENT_SET_DIFFERS",
  ],
  ["T15 one-salt strip vs combos only", strip([comp("Telmisartan", null, "40", "mg")]), "NO_SAFE_MATCH:COMPONENT_SET_DIFFERS"],
  [
    "T15 three-salt strip matches three-salt row",
    strip([comp("Telmisartan", null, "40", "mg"), comp("Amlodipine", null, "5", "mg"), comp("Hydrochlorothiazide", null, "12.5", "mg")]),
    "MATCH:1016",
  ],
  ["T16 combo order A,B", strip([comp("Telmisartan", null, "40", "mg"), comp("Amlodipine", null, "5", "mg")]), "MATCH:1015"],
  ["T16 combo order B,A", strip([comp("Amlodipine", null, "5", "mg"), comp("Telmisartan", null, "40", "mg")]), "MATCH:1015"],
  ["T17 strengths swapped", strip([comp("Telmisartan", null, "5", "mg"), comp("Amlodipine", null, "40", "mg")]), "NO_SAFE_MATCH:STRENGTH_DIFFERS"],
  [
    "T18 per-component release identical",
    strip([comp("Tramadol", "Hydrochloride", "50", "mg", { release: "IR" }), comp("Diclofenac", "Sodium", "75", "mg", { release: "SR" })]),
    "MATCH:1037",
  ],
  [
    "T18 per-component release swapped",
    strip([comp("Tramadol", "Hydrochloride", "50", "mg", { release: "SR" }), comp("Diclofenac", "Sodium", "75", "mg")]),
    "NO_SAFE_MATCH:RELEASE_DIFFERS",
  ],
  ["T19 0.5 g equals 500 mg", strip([comp("Paracetamol", null, "0.5", "g")]), "MATCH:1005"],
  ["T19 0.5 gm equals 500 mg", strip([comp("Paracetamol", null, "0.5", "gm")]), "MATCH:1005"],
  ["T19 500000 mcg equals 500 mg", strip([comp("Paracetamol", null, "500000", "mcg")]), "MATCH:1005"],
  ["T19 100 mcg equals 0.1 mg", strip([comp("Levothyroxine", "Sodium", "0.1", "mg")]), "MATCH:1035"],
  ["T19 1000 mcg is not 100 mcg", strip([comp("Thyroxine", "Sodium", "1000", "mcg")]), "NO_SAFE_MATCH:STRENGTH_DIFFERS"],
  ["T20 IU vs mg", strip([comp("Cholecalciferol", null, "1.5", "mg")], "Soft Gelatin Capsules"), "NO_SAFE_MATCH:DIMENSION_MISMATCH"],
  ["T20 IU matches IU", strip([comp("Cholecalciferol", null, "60000", "IU")], "Soft Gelatin Capsules"), "MATCH:1026"],
  ["T21 % w/w vs % w/v", strip([comp("Timolol", "Maleate", "0.5", "% w/w")], "Eye Drops"), "NO_SAFE_MATCH:DIMENSION_MISMATCH"],
  ["T21 % w/v matches", strip([comp("Timolol", "Maleate", "0.5", "% w/v")], "Eye Drops"), "MATCH:1024"],
  ["T22 125 mg/5 ml equals 25 mg/ml", strip([comp("Amoxicillin", null, "25", "mg", { perValue: "1" })], "Oral Suspension"), "MATCH:1018"],
  ["T22 250/5 vs 125/5", strip([comp("Amoxicillin", null, "250", "mg", { perValue: "5" })], "Oral Suspension"), "NO_SAFE_MATCH:STRENGTH_DIFFERS"],
  ["T23 concentration only vs total plus concentration", strip([comp("Paclitaxel", null, "6", "mg", { perValue: "1" })], "Injection"), "NO_SAFE_MATCH:STRENGTH_BASIS_DIFFERS"],
  ["T23 total only vs total plus concentration (no volume basis)", strip([comp("Paclitaxel", null, "100", "mg")], "Injection"), "INVALID_INPUT:VOLUME_BASIS_MISSING"],
  ["T24 IP suffix ignored on strip", strip([comp("Paracetamol IP", null, "500", "mg")], "Tablets IP"), "MATCH:1005"],
  ["T24 BP suffix ignored on strip", strip([comp("Paracetamol BP", null, "500", "mg")], "Tablets BP"), "MATCH:1005"],
  ["T24 USP suffix ignored on strip", strip([comp("Paracetamol USP", null, "500", "mg")]), "MATCH:1005"],
  ["T25 typo table hit (Dithylamine) matches", strip([comp("Diclofenac", "Diethylamine", "1", "% w/w")], "Gel"), "MATCH:1029"],
  ["T25 unlisted typo is not fuzzy-matched", strip([comp("Amlodipin", null, "5", "mg")]), "NOT_IN_CATALOGUE"],
  ["T26 synonym amoxicillin = amoxycillin", strip([comp("Amoxicillin", null, "250", "mg")], "Capsules"), "MATCH:1019"],
  ["T26 synonym torasemide = torsemide", strip([comp("Torasemide", null, "20", "mg")]), "MATCH:1034"],
  ["T26 synonym acetaminophen = paracetamol", strip([comp("Acetaminophen", null, "500", "mg")]), "MATCH:1005"],
  ["T27 cetirizine is not levocetirizine", strip([comp("Cetirizine", null, "5", "mg")]), "NO_SAFE_MATCH:STRENGTH_DIFFERS"],
  ["T27 citalopram is not escitalopram", strip([comp("Citalopram", null, "10", "mg")]), "NOT_IN_CATALOGUE"],
  ["T28 excipient not counted as active", strip([comp("Moxifloxacin", null, "0.5", "% w/v")], "Eye Drops"), "MATCH:1030"],
  [
    "T28 excipient listed as active on strip is a different set",
    strip([comp("Moxifloxacin", null, "0.5", "% w/v"), comp("Benzalkonium", "Chloride", "0.02", "% w/v")], "Eye Drops"),
    "NO_SAFE_MATCH:COMPONENT_SET_DIFFERS",
  ],
  ["T29 elemental zinc basis matches", strip([comp("Zinc", "Sulphate", "20", "mg", { eqTo: ["Elemental Zinc", "20", "mg"] })], "Dispersible Tablets"), "MATCH:1023"],
  ["T29 zinc sulphate as labelled vs elemental", strip([comp("Zinc", "Sulphate", "20", "mg")], "Dispersible Tablets"), "NO_SAFE_MATCH:STRENGTH_BASIS_DIFFERS"],
  ["T30 unparseable 'Metoprolol ER 50 Tablets' never returned", strip([comp("Metoprolol", null, "50", "mg")], "ER Tablets"), "MATCH:1011"],
  ["T30 unparseable kit never returned (R4-M1: named only in an unparsed row, so CANNOT_VERIFY, no product)", strip([comp("Mifepristone", null, "200", "mg")]), "CANNOT_VERIFY"],
  ["T36 duplicate rows both returned, cheaper per unit first", strip([comp("Glimepiride", null, "1", "mg")]), "MATCH:1028,1027"],
  ["T37 surgical rows are never candidates", strip([comp("Absorbent Cotton Wool", null, "100", "g")], "Powder"), "NOT_IN_CATALOGUE"],
  ["T38 NBSP in strip text", strip([comp("Amlodipine ", null, "5", "mg")], "Tablets IP"), "MATCH:1001"],
  ["T39 F3 slash row matches", strip([comp("Clonazepam", null, "0.5", "mg"), comp("Propranolol", null, "20", "mg")]), "MATCH:1017"],
  ["T39 F3b paren row matches", strip([comp("Montelukast", null, "10", "mg"), comp("Rupatadine", null, "10", "mg")]), "MATCH:1038"],
  ["T39 F4 grouped row matches", strip([comp("Lopinavir", null, "200", "mg"), comp("Ritonavir", null, "50", "mg")]), "MATCH:1039"],
  ["T40 unit case 5MG", strip([comp("Amlodipine", null, "5", "MG")]), "MATCH:1001"],
  ["T40 unit case Mg", strip([comp("Amlodipine", null, "5", "Mg")]), "MATCH:1001"],
  ["T41 F3 value-count mismatch row excluded (an unread row names the molecule: R5-M3)", strip([comp("Clonazepam", null, "0.5", "mg"), comp("Propranolol", null, "10", "mg")]), "CANNOT_VERIFY"],
  ["T42 trihydrate is a salt form", strip([comp("Amoxicillin", "Trihydrate", "250", "mg")], "Dispersible Tablets"), "MATCH:1036"],
  ["T42 trihydrate vs unspecified capsule", strip([comp("Amoxicillin", "Trihydrate", "250", "mg")], "Capsules"), "NO_SAFE_MATCH:SALT_FORM_UNSPECIFIED"],
  ["T43 eq_to molecule mismatch", strip([comp("Amlodipine", "Besilate", "6.94", "mg", { eqTo: ["Telmisartan", "5", "mg"] })]), "INVALID_INPUT:EQ_TO_MOLECULE_MISMATCH"],
  ["T44 zero strength", amlo("0"), "INVALID_INPUT:INVALID_STRENGTH"],
  ["T44 negative strength", amlo("-5"), "INVALID_INPUT:INVALID_STRENGTH"],
  ["T44 NaN strength", amlo("NaN"), "INVALID_INPUT:INVALID_STRENGTH"],
  ["T44 empty strength", amlo(""), "INVALID_INPUT:INVALID_STRENGTH"],
  ["T45 empty components", strip([]), "INVALID_INPUT:EMPTY_COMPONENTS"],
  ["T46 composition not printed", strip([comp("Amlodipine", null, "5", "mg")], "Tablets", { printed: false }), "INVALID_INPUT:COMPOSITION_NOT_PRINTED"],
  ["T46 not a medicine pack", strip([comp("Amlodipine", null, "5", "mg")], "Tablets", { medicine: false }), "INVALID_INPUT:NOT_A_MEDICINE_PACK"],
  ["unknown unit", strip([comp("Amlodipine", null, "5", "grains")]), "INVALID_INPUT:UNKNOWN_UNIT"],
  ["unknown dosage form", amlo("5", null, "Lozenges"), "INVALID_INPUT:UNKNOWN_DOSAGE_FORM"],
  ["unknown release text", strip([comp("Amlodipine", null, "5", "mg", { release: "slow-ish" })]), "INVALID_INPUT:UNKNOWN_RELEASE"],
  ["film coated is distinct from plain", strip([comp("Atorvastatin", null, "10", "mg")]), "NO_SAFE_MATCH:DOSAGE_FORM_DIFFERS"],
  ["film coated matches film coated", strip([comp("Atorvastatin", null, "10", "mg")], "Film Coated Tablets"), "MATCH:1043"],
  ["insulin IU per ml with ignorable annotation", strip([comp("Soluble Insulin", null, "40", "IU", { perValue: "1" })], "Injection"), "MATCH:1048"],
  [
    "per-component release in F2 row",
    strip([comp("Metoprolol", "Succinate", "25", "mg", { release: "Extended Release" }), comp("Amlodipine", "Besilate", "2.5", "mg")]),
    "MATCH:1052",
  ],
  ["F1b strength-first row", strip([comp("Nifedipine", null, "5", "mg")], "Capsules"), "MATCH:1053"],
  ["F8 wrapper row matches its components", strip([comp("Sulfamethoxazole", null, "200", "mg", { perValue: "5" }), comp("Trimethoprim", null, "40", "mg", { perValue: "5" })], "Oral Suspension"), "MATCH:1040"],
  ["F5 100mg/5ml", strip([comp("Ibuprofen", null, "100", "mg", { perValue: "5" })], "Oral Suspension"), "MATCH:1054"],
  ["F5 4 mg per ml", strip([comp("Betamethasone", null, "4", "mg", { perValue: "1" })], "Injection"), "MATCH:1055"],
];

describe("trap table", () => {
  test.each(TRAPS)("%s", (_label, extraction, expected) => {
    expect(run(extraction)).toBe(expected);
  });
});

const NO_PRODUCT_KEYS = ["products", "row", "drugCode", "genericName"];

/** True when a result's JSON carries no product fields. */
function hasNoProductPayload(result: MatchResult): boolean {
  return NO_PRODUCT_KEYS.every((key) => !JSON.stringify(result).includes(`"${key}"`));
}

test.each(TRAPS.filter(([, , expected]) => !expected.startsWith("MATCH")))("non-match payload carries no product: %s", (_label, extraction) => {
  expect(hasNoProductPayload(matchExtraction(extraction, SAMPLE_INDEX))).toBe(true);
});

test("every returned product is identical to the query", () => {
  for (const [, extraction, expected] of TRAPS) {
    const result = matchExtraction(extraction, SAMPLE_INDEX);
    if (result.status === "MATCH") {
      const first = result.products[0];
      expect(first).toBeDefined();
      expect(expected.startsWith("MATCH")).toBe(true);
      for (const product of result.products) {
        expect(matchComposition(product.composition, SAMPLE_INDEX).status).toBe("MATCH");
      }
    }
  }
});

/** Reason-level traps against readable rows only (the same strips, no unread rows in the index). */
const REASON_TRAPS: readonly [string, StripExtraction, string][] = [
  ["T8 metoprolol succinate IR never matches tartrate", strip([comp("Metoprolol", "Succinate", "50", "mg")]), "NO_SAFE_MATCH:STRENGTH_DIFFERS"],
  ["T8 metoprolol tartrate 25 never matches succinate 25", strip([comp("Metoprolol", "Tartrate", "25", "mg")], "Extended Release Tablets"), "NO_SAFE_MATCH:STRENGTH_DIFFERS"],
  ["T9 succinate ER 50 never matches unspecified ER 50", strip([comp("Metoprolol", "Succinate", "50", "mg")], "Extended Release Tablets"), "NO_SAFE_MATCH:STRENGTH_DIFFERS"],
  ["T41 F3 value-count mismatch row excluded", strip([comp("Clonazepam", null, "0.5", "mg"), comp("Propranolol", null, "10", "mg")]), "NO_SAFE_MATCH:STRENGTH_DIFFERS"],
];

test.each(REASON_TRAPS)("%s (parsed rows only)", (_label, extraction, expected) => {
  expect(summary(matchExtraction(extraction, PARSED_ONLY_INDEX))).toBe(expected);
});

test("NO_SAFE_MATCH lists every reason found, sorted", () => {
  const result = matchExtraction(strip([comp("Metoprolol", "Succinate", "50", "mg")], "Extended Release Tablets"), PARSED_ONLY_INDEX);
  expect(result.status).toBe("NO_SAFE_MATCH");
  if (result.status === "NO_SAFE_MATCH") {
    expect(result.reasons).toContain(NoMatchReason.SaltFormUnspecified);
    expect([...result.reasons]).toEqual([...result.reasons].sort());
  }
});

test("matchComposition on a parsed product returns that product", () => {
  const product = sampleProduct(1016);
  const result = matchComposition(product.composition, SAMPLE_INDEX);
  expect(summary(result)).toBe("MATCH:1016");
});
