/**
 * @file Property tests P1-P6 (fast-check, global seed 42, 500 runs each).
 */
import fc from "fast-check";
import { expect, test } from "vitest";
import { buildIndex } from "../catalogue-index";
import { matchComposition, matchExtraction } from "../match";
import { parseCatalogueRow } from "../parse-catalogue";
import { comparePrices, savingsPercent } from "../pricing";
import { mul, rational, toFractionString } from "../rational";
import { type Component, type Composition, DosageForm, type ParsedProduct, ReleaseType } from "../types";
import { comp, SAMPLE_INDEX, SAMPLE_PARSED, SAMPLE_ROWS, strip, summary } from "./helpers";

/** P4 rebuilds the index 500 times; allow for a loaded machine. */
const P4_TIMEOUT_MS = 30_000;
const PARSED = SAMPLE_PARSED.filter((p): p is ParsedProduct => p.kind === "parsed");
const MULTI = PARSED.filter((p) => p.composition.components.length > 1);
const INVENTED = ["zolarin", "quentapride", "morvastatin", "telvaprine", "brexolam", "fendrazine", "calupride", "norvexin"];
const capitalise = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

/** Drug codes returned for a composition (empty unless MATCH). */
function codes(composition: Composition): number[] {
  const result = matchComposition(composition, SAMPLE_INDEX);
  return result.status === "MATCH" ? result.products.map((p) => p.row.drugCode) : [];
}

test("P1 component permutation invariance", () => {
  const arb = fc.constantFrom(...MULTI).chain((product) =>
    fc.tuple(fc.constant(product), fc.shuffledSubarray([...product.composition.components], {
      minLength: product.composition.components.length,
      maxLength: product.composition.components.length,
    })),
  );
  fc.assert(
    fc.property(arb, ([product, shuffled]) => {
      const permuted: Composition = { ...product.composition, components: shuffled };
      expect(summary(matchComposition(permuted, SAMPLE_INDEX))).toBe(summary(matchComposition(product.composition, SAMPLE_INDEX)));
    }),
  );
});

type Mutation = "strength" | "release" | "dosage" | "salt" | "drop" | "add";

/** Multiply every strength of a component by an integer factor. */
function scaleComponent(component: Component, factor: bigint): Component {
  const scale = (s: Component["strength"]["total"]): Component["strength"]["total"] => (s === null ? null : { ...s, amount: mul(s.amount, rational(factor)) });
  return { ...component, strength: { total: scale(component.strength.total), perMl: scale(component.strength.perMl) } };
}

/** Apply one single-attribute mutation to a composition. */
function mutate(composition: Composition, kind: Mutation, index: number): Composition {
  const components = [...composition.components];
  const at = index % components.length;
  const target = components[at];
  if (target === undefined) {
    return composition;
  }
  const replace = (next: Component): Composition => ({ ...composition, components: components.map((c, i) => (i === at ? next : c)) });
  switch (kind) {
    case "strength":
      return replace(scaleComponent(target, 2n));
    case "release":
      return replace({ ...target, release: target.release === ReleaseType.SR ? ReleaseType.ER : ReleaseType.SR });
    case "dosage":
      return { ...composition, dosageForm: composition.dosageForm === DosageForm.Capsule ? DosageForm.Syrup : DosageForm.Capsule };
    case "salt":
      return replace({ ...target, saltForm: target.saltForm === "hydrobromide" ? "hyclate" : "hydrobromide" });
    case "drop":
      return components.length > 1 ? { ...composition, components: components.filter((_, i) => i !== at) } : replace(scaleComponent(target, 3n));
    case "add":
      return { ...composition, components: [...components, { ...target, molecule: `${target.molecule} added` }] };
  }
}

test("P2 any single mutation of a matching composition never matches the same drug code", () => {
  const kinds: Mutation[] = ["strength", "release", "dosage", "salt", "drop", "add"];
  fc.assert(
    fc.property(fc.constantFrom(...PARSED), fc.constantFrom(...kinds), fc.nat({ max: 10 }), (product, kind, index) => {
      expect(codes(product.composition)).toContain(product.row.drugCode);
      expect(codes(mutate(product.composition, kind, index))).not.toContain(product.row.drugCode);
    }),
  );
});

/** Format an integer mg amount as a decimal gram string. */
function asGrams(mg: number): string {
  return `${String(Math.floor(mg / 1000))}.${String(mg % 1000).padStart(3, "0")}`;
}

test("P3 unit rescaling (mg, g, mcg) preserves the result", () => {
  const molecules = ["Amlodipine", "Paracetamol", "Glimepiride", "Omeprazole", "Cetirizine"];
  fc.assert(
    fc.property(fc.constantFrom(...molecules), fc.integer({ min: 1, max: 2000 }), (molecule, mg) => {
      const asMg = summary(matchExtraction(strip([comp(molecule, null, String(mg), "mg")]), SAMPLE_INDEX));
      const asG = summary(matchExtraction(strip([comp(molecule, null, asGrams(mg), "g")]), SAMPLE_INDEX));
      const asMcg = summary(matchExtraction(strip([comp(molecule, null, String(mg * 1000), "mcg")]), SAMPLE_INDEX));
      expect(asG).toBe(asMg);
      expect(asMcg).toBe(asMg);
    }),
  );
});

test("P4 determinism: same input, any catalogue row order, same result", () => {
  fc.assert(
    fc.property(fc.shuffledSubarray([...SAMPLE_ROWS], { minLength: SAMPLE_ROWS.length, maxLength: SAMPLE_ROWS.length }), fc.constantFrom(...PARSED), (rows, product) => {
      const index = buildIndex(rows.map((row) => parseCatalogueRow(row)));
      expect(summary(matchComposition(product.composition, index))).toBe(summary(matchComposition(product.composition, SAMPLE_INDEX)));
    }),
  );
}, P4_TIMEOUT_MS);

const strengthArb = fc.oneof(fc.integer({ min: 1, max: 1000 }).map(String), fc.tuple(fc.integer({ min: 0, max: 99 }), fc.integer({ min: 1, max: 9 })).map(([w, f]) => `${String(w)}.${String(f)}`));

/** Convert a decimal string to its exact fraction text. */
function decimalAsFraction(text: string): string {
  const [whole = "0", fraction = ""] = text.split(".");
  const den = 10n ** BigInt(fraction.length);
  return toFractionString(rational(BigInt(whole + fraction), den));
}

test("P5 generated F1/F2/F3 names parse back to their inputs", () => {
  const pair = fc.uniqueArray(fc.constantFrom(...INVENTED), { minLength: 2, maxLength: 2 });
  fc.assert(
    fc.property(fc.constantFrom("F1", "F2", "F3"), pair, strengthArb, strengthArb, (form, [a = "", b = ""], x, y) => {
      const name =
        form === "F1" ? `${capitalise(a)} Tablets IP ${x}mg`
        : form === "F2" ? `${capitalise(a)} ${x}mg and ${capitalise(b)} ${y}mg Tablets`
        : `${capitalise(a)} + ${capitalise(b)} Tablet (${x}/${y} Mg)`;
      const parsed = parseCatalogueRow({ drugCode: 1, genericName: name, groupName: "g", unitSize: "10's", mrp: 1 });
      expect(parsed.kind).toBe("parsed");
      if (parsed.kind === "parsed") {
        expect(parsed.form).toBe(form);
        const expected = form === "F1" ? [[a, x]] : [[a, x], [b, y]];
        const actual = parsed.composition.components.map((c) => [c.molecule, c.strength.total === null ? "" : toFractionString(c.strength.total.amount)]);
        expect(actual).toEqual(expected.map(([m = "", v = ""]) => [m, decimalAsFraction(v)]));
      }
    }),
  );
});

test("P6 savings percent is always 0..100 and never NaN", () => {
  const paise = fc.integer({ min: 1, max: 10_000_000 });
  fc.assert(
    fc.property(paise, paise, fc.integer({ min: 1, max: 100 }), fc.integer({ min: 1, max: 100 }), (g, b, gCount, bCount) => {
      const row = { drugCode: 1, genericName: "x", groupName: "g", unitSize: `${String(gCount)}'s`, mrp: g / 100 };
      const result = comparePrices(row, { mrpInr: (b / 100).toFixed(2), appliesTo: "pack", packCount: bCount, packVolumeMl: null });
      if (result.savings.kind === "percent") {
        expect(Number.isInteger(result.savings.percent)).toBe(true);
        expect(result.savings.percent).toBeGreaterThanOrEqual(0);
        expect(result.savings.percent).toBeLessThanOrEqual(100);
      } else {
        expect(["noSaving", "brandedPriceMissing", "notComparable", "priceNotListed"]).toContain(result.savings.kind);
      }
      const direct = savingsPercent(rational(BigInt(Math.min(g, b))), rational(BigInt(Math.max(g, b))));
      expect(direct >= 0 && direct <= 100 && !Number.isNaN(direct)).toBe(true);
    }),
  );
});

test("property runs use the global seed 42 and 500 runs", () => {
  expect(fc.readConfigureGlobal()).toMatchObject({ seed: 42, numRuns: 500 });
});
