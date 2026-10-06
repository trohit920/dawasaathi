/**
 * @file Grammar coverage beyond the plan examples: typo table, synonyms, release terms,
 * dosage forms and normalisation (N1-N5) on handwritten names.
 */
import { expect, test } from "vitest";
import { parseSummary } from "./describe";

const TYPOS: readonly [string, string][] = [
  ["Diclofenac Dithylamine Gel 1% w/w", "F1 diclofenac|diethylamine|1percent_ww|-|IR|as_labelled :: gel"],
  ["Linceed Oil 10% w/w and Menthol 2% w/w Cream", "F2 linseed oil|_|10percent_ww|-|IR|as_labelled ; menthol|_|2percent_ww|-|IR|as_labelled :: cream"],
  ["Chlorthalidon Tablets 12.5mg", "F1 chlorthalidone|_|25/2mg|-|IR|as_labelled :: tablet"],
  ["Metoprolol Succinate (Extended-relase) 50mg and Cilnidipine 10mg Tablets", "F2 metoprolol|succinate|50mg|-|ER|as_labelled ; cilnidipine|_|10mg|-|IR|as_labelled :: tablet"],
  ["Thiocholchicoside Capsules 4mg", "F1 thiocolchicoside|_|4mg|-|IR|as_labelled :: capsule"],
  ["Dibutyl Pthalate Lotion 5% w/w", "F1 dibutyl phthalate|_|5percent_ww|-|IR|as_labelled :: lotion"],
];

const SYNONYMS: readonly [string, string][] = [
  ["Amoxycillin Capsules IP 500mg", "F1 amoxicillin|_|500mg|-|IR|as_labelled :: capsule"],
  ["Frusemide Tablets IP 40mg", "F1 furosemide|_|40mg|-|IR|as_labelled :: tablet"],
  ["Lignocaine Hydrochloride Injection IP 2% w/v", "F1 lidocaine|hydrochloride|2percent_wv|-|IR|as_labelled :: injection"],
  ["Amlodipine Besylate Tablets 5mg", "F1 amlodipine|besilate|5mg|-|IR|as_labelled :: tablet"],
  ["Bromocriptine Mesylate Tablets IP 2.5mg", "F1 bromocriptine|mesilate|5/2mg|-|IR|as_labelled :: tablet"],
  ["Ferrous Sulphate Tablets 200mg", "F1 ferrous|sulfate|200mg|-|IR|as_labelled :: tablet"],
  ["Cholecalciferol Soft Gelatin Capsule 60000 IU", "F1 vitamin d3|_|60000iu|-|IR|as_labelled :: soft_gelatin_capsule"],
  ["Paracetamol Tablets IP 650mg", "F1 acetaminophen|_|650mg|-|IR|as_labelled :: tablet"],
  ["Thyroxine Sodium Tablets IP 50mcg", "F1 levothyroxine|sodium|1/20mg|-|IR|as_labelled :: tablet"],
  ["Amoxycillin 500mg and Potassium Clavulanate 125mg Tablets IP", "F2 amoxicillin|_|500mg|-|IR|as_labelled ; clavulanic acid|potassium|125mg|-|IR|as_labelled :: tablet"],
  ["Sodium Valproate Tablets 200mg", "F1 valproic acid|sodium|200mg|-|IR|as_labelled :: tablet"],
];

const RELEASES: readonly [string, string][] = [
  ["Metformin Sustained Release Tablets 500mg", "SR"],
  ["Metformin SR Tablets 500mg", "SR"],
  ["Metformin Extended Release Tablets 500mg", "ER"],
  ["Metformin XR Tablets 500mg", "ER"],
  ["Metformin Prolonged-release Tablets 500mg", "PR"],
  ["Metformin Controlled Release Tablets 500mg", "CR"],
  ["Metformin Modified Release Tablets 500mg", "MR"],
  ["Pantoprazole Gastro-resistant Tablets 40mg", "DR_GR"],
  ["Pantoprazole Delayed Release Tablets 40mg", "DR_GR"],
  ["Aspirin Enteric Coated Tablets 75mg", "DR_GR"],
  ["Metformin Tablets 500mg", "IR"],
];

const FORMS: readonly [string, string][] = [
  ["Ondansetron Orally Disintegrating Tablets 4mg", "orally_disintegrating"],
  ["Calcium Carbonate Chewable Tablets 500mg", "chewable_tablet"],
  ["Vitamin C Effervescent Tablets 1000mg", "effervescent_tablet"],
  ["Cefixime Dry Syrup 50mg per 5ml", "dry_syrup"],
  ["Ibuprofen Oral Suspension 100mg/5ml", "oral_suspension"],
  ["Ofloxacin Ear Drops 0.3% w/v", "ear_drops"],
  ["Chloramphenicol Eye Ointment 1% w/w", "eye_ointment"],
  ["Budesonide Respules 0.5mg per 2ml", "respules"],
  ["Salbutamol Inhaler 100mcg", "inhaler_mdi"],
  ["Bisacodyl Suppositories 10mg", "suppository"],
  ["Ketoconazole Shampoo 2% w/v", "shampoo"],
  ["Atorvastatin Film Coated Tablets 10mg", "tablet+film"],
  ["Tiotropium Rotacaps 18mcg", "dry_powder_capsule"],
];

test.each(TYPOS)("typo table: %s", (name, expected) => {
  expect(parseSummary(name)).toBe(expected);
});

test.each(SYNONYMS)("synonyms: %s", (name, expected) => {
  expect(parseSummary(name)).toBe(expected);
});

test.each(RELEASES)("release: %s -> %s", (name, release) => {
  expect(parseSummary(name)).toMatch(new RegExp(`\\|${release}\\|as_labelled :: `, "u"));
});

test.each(FORMS)("dosage form: %s -> %s", (name, form) => {
  expect(parseSummary(name).endsWith(`:: ${form}`)).toBe(true);
});

test.each([
  ["Amlodipine Tablets IP 5mg", "Amlodipine Tablets IP 5mg"],
  ["Amlodipine  Tablets\tIP 5mg", "Amlodipine Tablets IP 5mg"],
  ["AMLODIPINE TABLETS IP 5MG", "Amlodipine Tablets IP 5mg"],
  ["Amlodipine Tablets BP 5mg", "Amlodipine Tablets IP 5mg"],
  ["Amlodipine Tablets USP 5mg", "Amlodipine Tablets IP 5mg"],
  ["Amlodipine Tablets I.P. 5mg", "Amlodipine Tablets IP 5mg"],
  ["Amlodipine Tablets IP 5mg.", "Amlodipine Tablets IP 5mg"],
])("T38/T24 %j parses like %j", (variant, reference) => {
  expect(parseSummary(variant)).toBe(parseSummary(reference));
});

test.each([
  ["Ringer Lactate Infusion", "NP:NO_STRENGTH"],
  ["Multivitamin Drops", "NP:MULTIVITAMIN_WITHOUT_STRENGTHS"],
  ["Glycolic Acid Cream 6%", "NP:PERCENT_BASIS_MISSING"],
  ["Pancreatin Capsules 40000", "NP:UNIT_MISSING"],
  ["Lactulose Solution 10g per 15ml", "NP:UNKNOWN_DOSAGE_FORM"],
  ["Bortezomib 2mg powder for Injection", "NP:MULTIPLE_DOSAGE_FORMS"],
  ["Dehydroepiandrosterone (Micronized) 25 mg Capsule", "NP:UNKNOWN_PAREN"],
  ["Stevia Sweetener (Natural (Tablets)) 100mg Tablets", "NP:UNKNOWN_PAREN"],
  ["Propranolol 40mg Sustained Release) and Flunarizine 10mg Tablets", "NP:UNSUPPORTED_SYNTAX"],
  ["Bilastine 20mg Montelukast 10mg Tablets", "NP:TRAILING_TEXT"],
  ["Ofloxacin 0.3% w/v Eye/Ear Drops", "NP:TRAILING_TEXT"],
  ["Cefixime 200 mg and Lactic Acid Bacillus Tablets", "NP:COMPONENT_WITHOUT_STRENGTH"],
  ["Tramadol (SR) 50mg Immediate Release Tablets", "NP:CONFLICTING_RELEASE"],
  ["Amlodipine 5 grains Tablets", "NP:UNIT_MISSING"],
])("not parseable: %s", (name, expected) => {
  expect(parseSummary(name)).toBe(expected);
});

test("T37 surgical group is excluded even with a strength", () => {
  expect(parseSummary("Disposable Syringe 5 ml", "Surgical & Medical Consumables")).toBe("NP:SURGICAL_GROUP");
});
