/**
 * @file Ported verbatim from .dev/tester-probes/round2/real2.probe.test.ts.
 * Round-2 tester probes on the real local catalogue (read-only).
 * Sweeps every strip-expressible product with Unicode, mixed-script and eq.-to attacks,
 * and checks specific real rows (valproate combo, ODT strips, total-only liquids).
 */
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { canonicalComposition, toStrip } from "../../lib/match/eval-mutations";
import type { StripExtraction } from "../../lib/match/extraction-types";
import { matchExtraction } from "../../lib/match/match";
import { loadCatalogue } from "../../lib/match/serialise";
import type { ParsedProduct } from "../../lib/match/types";
import { comp, strip, summary } from "../../lib/match/__tests__/helpers";

const CATALOGUE = loadCatalogue(JSON.parse(readFileSync("public/data/catalogue.json", "utf8")) as unknown);
const INDEX = CATALOGUE.index;
const PRODUCTS: ParsedProduct[] = [...INDEX.byKey.values()].flat();
const STRIPS = PRODUCTS.map((p) => ({ p, s: toStrip(p.composition) })).filter((x): x is { p: ParsedProduct; s: StripExtraction } => x.s !== null);

/** Apply a transform to every strip-expressible product and list the ones that MATCH. */
function sweep(transform: (s: StripExtraction) => StripExtraction | null): string[] {
  const wrong: string[] = [];
  for (const { p, s } of STRIPS) {
    const t = transform(s);
    if (t === null) continue;
    const r = matchExtraction(t, INDEX);
    if (r.status === "MATCH") wrong.push(`${String(p.row.drugCode)} ${p.row.genericName}`);
  }
  return wrong;
}

const insertZw = (text: string): string => (text.length > 2 ? `${text.slice(0, 2)}\u200b${text.slice(2)}` : text);

test.each([
  ["Hindi prefix in dosage", (s: StripExtraction) => ({ ...s, dosage_form_as_printed: `गोली ${s.dosage_form_as_printed}` })],
  ["unknown Latin modifier 'Retard'", (s: StripExtraction) => ({ ...s, dosage_form_as_printed: `Retard ${s.dosage_form_as_printed}` })],
  ["unknown modifier glued by soft hyphen", (s: StripExtraction) => ({ ...s, dosage_form_as_printed: `DT­${s.dosage_form_as_printed}` })],
  ["Cyrillic-S release 'SR'", (s: StripExtraction) => ({ ...s, release_as_printed: "ЅR" })],
  ["release field with Hindi", (s: StripExtraction) => ({ ...s, release_as_printed: "धीमी" })],
  ["molecule with ZWSP inside", (s: StripExtraction) => ({ ...s, components: s.components.map((c, i) => (i === 0 ? { ...c, molecule: insertZw(c.molecule) } : c)) })],
  ["first component eq. to itself in base terms (no basis rule)", (s: StripExtraction) => {
    const [first] = s.components;
    if (first?.eq_to !== null || first.molecule === "amlodipine" || first.strength_unit.includes("%")) return null;
    return { ...s, components: s.components.map((c, i) => (i === 0 ? { ...c, eq_to: { molecule: c.molecule, strength_value: c.strength_value, strength_unit: c.strength_unit } } : c)) };
  }],
])("real sweep: %s never yields MATCH", (_label, transform) => {
  const wrong = sweep(transform);
  expect(wrong.slice(0, 5), `COUNT=${String(wrong.length)}`).toEqual([]);
});

test("real 1807: sodium valproate 333 + valproic acid 145 CR matches; swapped does not", () => {
  const va = (a: string, b: string) => strip([comp("Sodium Valproate", null, a, "mg", { release: "Controlled Release" }), comp("Valproic acid", null, b, "mg", { release: "Controlled Release" })], "Tablets");
  expect(summary(matchExtraction(va("333", "145"), INDEX))).toBe("MATCH:1807");
  expect(summary(matchExtraction(va("145", "333"), INDEX))).not.toMatch(/^MATCH/u);
});

test("real: an ODT tablet strip does not match the oral disintegrating STRIPS (film) product 2269", () => {
  const r = summary(matchExtraction(strip([comp("Ondansetron", null, "8", "mg")], "Orally Disintegrating Tablets"), INDEX));
  expect(r).not.toContain("2269");
});

test("real: an oral liquid strip with no per-volume never matches (basis of a liquid total is unknown)", () => {
  const r = summary(matchExtraction(strip([comp("Azithromycin", null, "200", "mg")], "Oral Suspension"), INDEX));
  expect(r).not.toMatch(/^MATCH/u);
});

test("real: canonical identity of all returned rows for every positive", () => {
  const bad: string[] = [];
  for (const { p, s } of STRIPS) {
    const r = matchExtraction(s, INDEX);
    if (r.status !== "MATCH" || r.products.some((x) => canonicalComposition(x.composition) !== canonicalComposition(p.composition))) bad.push(String(p.row.drugCode));
  }
  expect(bad).toEqual([]);
});
