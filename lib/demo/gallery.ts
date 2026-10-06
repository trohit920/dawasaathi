/**
 * @file The 12 demo strips. Compositions mirror real Jan Aushadhi catalogue entries;
 * brands are "DEMO STRIP NN / Sample Pharma (fictional)" and MRPs are illustrative.
 * Coverage: single salt, 2- and 3-salt combos, SR, syrup per 5 ml, eye drops %, an
 * eq.-to strip, a strength trap (no safe match), a molecule not in the list, 3 without MRP.
 */

/** One printed ingredient line on a demo strip. */
export interface DemoComponent {
  readonly printed: string;
  readonly molecule: string;
  readonly salt: string | null;
  readonly value: string;
  readonly unit: string;
  readonly perVolumeMl?: string;
  readonly eqTo?: { readonly molecule: string; readonly value: string; readonly unit: string };
  readonly release?: string;
}

/** Pack artwork style. */
export type DemoLayout = "foil" | "box" | "bottle" | "dropper";

/** Outcome the demo is meant to show against the real catalogue. */
export type DemoExpectation = { readonly status: "MATCH"; readonly drugCodes: readonly number[] } | { readonly status: "NO_SAFE_MATCH" | "NOT_IN_CATALOGUE" };

/** One demo strip. */
export interface DemoSpec {
  readonly id: string;
  readonly layout: DemoLayout;
  readonly accent: string;
  readonly heading: string;
  readonly components: readonly DemoComponent[];
  readonly dosagePrinted: string;
  readonly packCount: number | null;
  readonly packVolumeMl: string | null;
  readonly mrp: string | null;
  readonly expected: DemoExpectation;
}

/** Fictional maker printed on every strip. */
export const DEMO_MAKER = "Sample Pharma (fictional)";

/** Label printed on every demo strip. */
export function demoLabel(id: string): string {
  return `DEMO STRIP ${id}`;
}

const mg = (printed: string, molecule: string, value: string, extra: Partial<DemoComponent> = {}): DemoComponent => ({ printed, molecule, salt: null, value, unit: "mg", ...extra });

/** The gallery, in display order. */
export const DEMO_GALLERY: readonly DemoSpec[] = [
  { id: "01", layout: "foil", accent: "#c0392b", heading: "Each uncoated tablet contains:", components: [mg("Paracetamol IP 500 mg", "Paracetamol", "500")], dosagePrinted: "Tablets", packCount: 10, packVolumeMl: null, mrp: "30.00", expected: { status: "MATCH", drugCodes: [23] } },
  { id: "02", layout: "foil", accent: "#1f6f8b", heading: "Each tablet contains:", components: [mg("Telmisartan IP 40 mg", "Telmisartan", "40"), mg("Amlodipine IP 5 mg", "Amlodipine", "5")], dosagePrinted: "Tablets", packCount: 15, packVolumeMl: null, mrp: "142.50", expected: { status: "MATCH", drugCodes: [417] } },
  { id: "03", layout: "box", accent: "#6b4f1d", heading: "Each tablet contains:", components: [mg("Metformin 500 mg (Sustained Release)", "Metformin", "500", { release: "Sustained Release" }), mg("Glimepiride IP 2 mg", "Glimepiride", "2"), mg("Pioglitazone IP 15 mg", "Pioglitazone", "15")], dosagePrinted: "Tablets", packCount: 10, packVolumeMl: null, mrp: "96.00", expected: { status: "MATCH", drugCodes: [1646] } },
  { id: "04", layout: "foil", accent: "#2e7d32", heading: "Each sustained release tablet contains:", components: [mg("Metformin IP 850 mg", "Metformin", "850")], dosagePrinted: "Sustained Release Tablets", packCount: 10, packVolumeMl: null, mrp: "58.00", expected: { status: "MATCH", drugCodes: [960] } },
  { id: "05", layout: "bottle", accent: "#0e7c66", heading: "Each 5 ml contains:", components: [mg("Levosalbutamol 1 mg", "Levosalbutamol", "1", { perVolumeMl: "5" })], dosagePrinted: "Syrup", packCount: null, packVolumeMl: "100", mrp: null, expected: { status: "MATCH", drugCodes: [561] } },
  { id: "06", layout: "dropper", accent: "#0b6e8a", heading: "Composition:", components: [{ printed: "Ciprofloxacin 0.3% w/v", molecule: "Ciprofloxacin", salt: null, value: "0.3", unit: "% w/v" }], dosagePrinted: "Eye Drops", packCount: null, packVolumeMl: "5", mrp: "24.00", expected: { status: "MATCH", drugCodes: [344] } },
  { id: "07", layout: "foil", accent: "#a04000", heading: "Each tablet contains:", components: [mg("Amlodipine Besilate IP eq. to Amlodipine 5 mg", "Amlodipine", "6.94", { salt: "Besilate", eqTo: { molecule: "Amlodipine", value: "5", unit: "mg" } }), mg("Bisoprolol Fumarate 5 mg", "Bisoprolol", "5", { salt: "Fumarate" })], dosagePrinted: "Tablets", packCount: 10, packVolumeMl: null, mrp: "118.00", expected: { status: "MATCH", drugCodes: [1503] } },
  { id: "08", layout: "foil", accent: "#7f1d1d", heading: "Each tablet contains:", components: [mg("Paracetamol IP 325 mg", "Paracetamol", "325")], dosagePrinted: "Tablets", packCount: 10, packVolumeMl: null, mrp: "18.00", expected: { status: "NO_SAFE_MATCH" } },
  { id: "09", layout: "box", accent: "#34495e", heading: "Each film coated tablet contains:", components: [mg("Vonoprazan 20 mg", "Vonoprazan", "20")], dosagePrinted: "Tablets", packCount: 10, packVolumeMl: null, mrp: "185.00", expected: { status: "NOT_IN_CATALOGUE" } },
  { id: "10", layout: "foil", accent: "#1e8449", heading: "Each tablet contains:", components: [mg("Montelukast Sodium IP 10 mg", "Montelukast", "10", { salt: "Sodium" }), mg("Levocetirizine IP 5 mg", "Levocetirizine", "5")], dosagePrinted: "Tablets", packCount: 10, packVolumeMl: null, mrp: null, expected: { status: "MATCH", drugCodes: [252] } },
  { id: "11", layout: "foil", accent: "#5d6d7e", heading: "Each tablet contains:", components: [mg("Atorvastatin IP 10 mg", "Atorvastatin", "10")], dosagePrinted: "Tablets", packCount: 10, packVolumeMl: null, mrp: null, expected: { status: "MATCH", drugCodes: [266] } },
  { id: "12", layout: "box", accent: "#b9770e", heading: "Each capsule contains:", components: [mg("Pantoprazole 40 mg (Gastro-resistant)", "Pantoprazole", "40", { release: "Gastro-resistant" }), mg("Domperidone 30 mg (Prolonged Release)", "Domperidone", "30", { release: "Prolonged Release" })], dosagePrinted: "Capsules", packCount: 10, packVolumeMl: null, mrp: "88.00", expected: { status: "MATCH", drugCodes: [465] } },
];

/** Look up a demo strip by id. */
export function demoById(id: string): DemoSpec | undefined {
  return DEMO_GALLERY.find((spec) => spec.id === id);
}
