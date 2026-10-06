/**
 * @file Every catalogue name example quoted in the WP2 grammar section of the plan,
 * typed in by hand, parses to the expected grammar form and composition.
 */
import { expect, test } from "vitest";
import { parseSummary } from "./describe";

const EXAMPLES: readonly [string, string][] = [
  ["Risperidone Tablets IP 4mg", "F1 risperidone|_|4mg|-|IR|as_labelled :: tablet"],
  ["Metoprolol Succinate Extended Release Tablets IP 12.5mg", "F1 metoprolol|succinate|25/2mg|-|ER|as_labelled :: tablet"],
  ["Torsemide Tablets IP 20 mg", "F1 torasemide|_|20mg|-|IR|as_labelled :: tablet"],
  ["Nifedipine 5Mg Capsule", "F1b nifedipine|_|5mg|-|IR|as_labelled :: capsule"],
  ["Diclofenac 200mg Transdermal patch", "F1b diclofenac|_|200mg|-|IR|as_labelled :: transdermal_patch"],
  ["Cephalexin Tablets IP 125mg (Dispersible)", "F1c cephalexin|_|125mg|-|IR|as_labelled :: dispersible_tablet"],
  [
    "Metoprolol Succinate 25mg (Extended Release) and Amlodipine Besilate 2.5mg Tablets IP",
    "F2 metoprolol|succinate|25mg|-|ER|as_labelled ; amlodipine|besilate|5/2mg|-|IR|as_labelled :: tablet",
  ],
  [
    "Tramadol Hydrochloride (IR) 50mg and Diclofenac Sodium (SR) 75mg Tablets",
    "F2 tramadol|hydrochloride|50mg|-|IR|as_labelled ; diclofenac|sodium|75mg|-|SR|as_labelled :: tablet",
  ],
  [
    "Desvenlafaxine Extended Release 50mg and Clonazepam 0.5mg Tablets",
    "F2 desvenlafaxine|_|50mg|-|ER|as_labelled ; clonazepam|_|1/2mg|-|IR|as_labelled :: tablet",
  ],
  [
    "Telmisartan 40mg + Metoprolol ER 25mg + Chlorthalidon 12.5mg Tablets",
    "F2b telmisartan|_|40mg|-|IR|as_labelled ; metoprolol|_|25mg|-|ER|as_labelled ; chlorthalidone|_|25/2mg|-|IR|as_labelled :: tablet",
  ],
  ["Clonazepam + Propranolol Tablet (0.5/20 Mg)", "F3 clonazepam|_|1/2mg|-|IR|as_labelled ; propranolol|_|20mg|-|IR|as_labelled :: tablet"],
  ["S-Metoprolol + Telmisartan Tablet (25/ 20Mg)", "F3 s-metoprolol|_|25mg|-|IR|as_labelled ; telmisartan|_|20mg|-|IR|as_labelled :: tablet"],
  ["Rupatadine (10Mg) + Montelukast (10Mg) Tablet", "F3b rupatadine|_|10mg|-|IR|as_labelled ; montelukast|_|10mg|-|IR|as_labelled :: tablet"],
  ["Lopinavir and Ritonavir Tablets IP (200mg + 50mg)", "F4 lopinavir|_|200mg|-|IR|as_labelled ; ritonavir|_|50mg|-|IR|as_labelled :: tablet"],
  ["Paclitaxel Injection IP 100mg (6mg/ml)", "F1 paclitaxel|_|100mg|6mg|IR|as_labelled :: injection"],
  [
    "Co-trimoxazole (Sulphamethoxazole 200mg and Trimethoprim 40mg per 5ml) Oral Suspension IP",
    "F8 sulfamethoxazole|_|-|40mg|IR|as_labelled ; trimethoprim|_|-|8mg|IR|as_labelled :: oral_suspension",
  ],
  [
    "Janaushadhi Mouth Ulcer Gel (Choline Salicylate 8.7% w/w and Lignocaine Hydrochloride 2% w/w)",
    "F8 choline salicylate|_|87/10percent_ww|-|IR|as_labelled ; lidocaine|hydrochloride|2percent_ww|-|IR|as_labelled :: gel",
  ],
  ["Omeprazole 20mg (Sodium Bicarbonate 1100mg as buffer) Capsules", "F1b omeprazole|_|20mg|-|IR|as_labelled :: capsule"],
  [
    "Moxifloxacin 0.5% w/v and Benzalkonium Chloride 0.02% w/v (As Preservative) Eye Drops",
    "F2 moxifloxacin|_|1/2percent_wv|-|IR|as_labelled :: eye_drops",
  ],
  ["Zinc Sulphate Dispersible Tablets 20mg (As Elemental Zinc)", "F1 zinc|sulfate|20mg|-|IR|elemental :: dispersible_tablet"],
  ["Diclofenac (Diclofenac Diethylamine) Gel 1.16% w/w", "F1 diclofenac|diethylamine|29/25percent_ww|-|IR|as_labelled :: gel"],
  [
    "Glyceryl Trinitrate Controlled Release Tablets 2.6mg (Nitroglycerin Controlled Release Tablets)",
    "F1 nitroglycerin|_|13/5mg|-|CR|as_labelled :: tablet",
  ],
  ["S(-)Amlodipine Tablets 2.5mg", "F1 s-amlodipine|_|5/2mg|-|IR|as_labelled :: tablet"],
  ["S (-) Amlodipine Tablets 2.5mg", "F1 s-amlodipine|_|5/2mg|-|IR|as_labelled :: tablet"],
  ["S- Amlodipine Tablets 2.5mg", "F1 s-amlodipine|_|5/2mg|-|IR|as_labelled :: tablet"],
  ["Soluble Insulin Injection IP 40 IU per ml (R-DNA Origin)", "F1 soluble insulin|_|-|40iu|IR|as_labelled :: injection"],
  ["Halobetasol & Fusidic Acid Cream 0.05/2%", "NP:PERCENT_BASIS_MISSING"],
  ["Metoprolol ER 50 Tablets", "NP:UNIT_MISSING"],
  ["Combipack of Ambrisentan 5mg and Tadalafil 20mg Tablets", "NP:KIT"],
  ["Combi kit of Torasemide 20mg Tablets and Eplerenone 25mg Tablets", "NP:KIT"],
  ["Vitamin B Complex Tablets", "NP:MULTIVITAMIN_WITHOUT_STRENGTHS"],
  ["Clonazepam + Propranolol Tablet (0.5/20/10 Mg)", "NP:VALUE_COUNT_MISMATCH"],
];

test.each(EXAMPLES)("%s", (name, expected) => {
  expect(parseSummary(name)).toBe(expected);
});
