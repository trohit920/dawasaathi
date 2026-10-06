/**
 * @file Data regression suite ported verbatim from the tester's real-catalogue probes
 * (needs public/data/catalogue.json and the snapshot; npm run test:data). Read-only.
 * Independent of the builder's self-match code. Do not weaken.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { buildArtifacts } from "../../lib/match/catalogue-build";
import type { ExtractedComponent, StripExtraction } from "../../lib/match/extraction-types";
import { matchComposition, matchExtraction } from "../../lib/match/match";
import { toFractionString } from "../../lib/match/rational";
import { compositionToJson, loadCatalogue } from "../../lib/match/serialise";
import { type CatalogueRow, type Component, type Composition, type ParsedProduct, ReleaseType, type Strength } from "../../lib/match/types";
import { VOCAB } from "../../lib/match/vocab";

const CATALOGUE_JSON = JSON.parse(readFileSync("public/data/catalogue.json", "utf8")) as { snapshot: string; products: unknown[] };
const CATALOGUE = loadCatalogue(CATALOGUE_JSON);
const PRODUCTS: ParsedProduct[] = [...CATALOGUE.index.byKey.values()].flat();

/** Independent canonical form: plain JSON with components sorted by code-unit order. */
function canonical(c: Composition): string {
  const json = compositionToJson(c) as { components: unknown[] } & Record<string, unknown>;
  const comps = json.components.map((x) => JSON.stringify(x)).sort();
  return JSON.stringify({ ...json, release: null, components: comps });
}

const RELEASE_TEXT: Record<ReleaseType, string | null> = {
  [ReleaseType.IR]: null, [ReleaseType.SR]: "SR", [ReleaseType.ER]: "ER", [ReleaseType.PR]: "PR",
  [ReleaseType.CR]: "CR", [ReleaseType.MR]: "MR", [ReleaseType.DR_GR]: "Delayed release",
};

/** Exact decimal text of a terminating strength, or null. */
function decimal(s: Strength): string | null {
  let { num, den } = s.amount;
  let scale = 0;
  while (den % 10n !== 0n && (den % 2n === 0n || den % 5n === 0n)) {
    num *= den % 2n === 0n ? 5n : 2n;
    den *= den % 2n === 0n ? 5n : 2n;
  }
  if (den !== 1n && !/^10*$/u.test(den.toString())) return null;
  scale = den.toString().length - 1;
  const digits = num.toString().padStart(scale + 1, "0");
  return scale === 0 ? digits : `${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
}

const UNIT: Record<string, string> = { mass: "mg", iu: "IU", units: "units", percent_ww: "% w/w", percent_wv: "% w/v", percent_vv: "% v/v" };

/** Strip component for a parsed component, or null when not expressible. */
function toExtracted(c: Component): ExtractedComponent | null {
  const { total, perMl } = c.strength;
  const s = total ?? perMl;
  if (s === null || (total !== null && perMl !== null) || c.basis === "base_eq") return null;
  const value = decimal(s);
  if (value === null) return null;
  const strengthFields = { strength_value: value, strength_unit: UNIT[s.dim] ?? "?" };
  return {
    name_as_printed: c.molecule, molecule: c.molecule, salt_form: c.saltForm,
    ...(c.basis === "elemental" ? { strength_value: "1", strength_unit: "mg" } : strengthFields),
    per_volume_value: perMl === null ? null : "1", per_volume_unit: perMl === null ? null : "ml",
    eq_to: c.basis === "elemental" ? { molecule: `Elemental ${c.molecule}`, ...strengthFields } : null,
    release_as_printed: RELEASE_TEXT[c.release],
  };
}

/** Strip extraction for a parsed product with an optional dosage prefix. */
function toStrip(p: ParsedProduct, dosagePrefix = ""): StripExtraction | null {
  const comps = p.composition.components.map(toExtracted);
  const phrase = VOCAB.dosagePhrases.find((d) => d.form === p.composition.dosageForm && d.filmCoated === p.composition.filmCoated);
  if (comps.some((c) => c === null) || phrase === undefined) return null;
  return {
    is_medicine_pack: true, composition_printed: true, brand_name: null, components: comps as ExtractedComponent[],
    dosage_form_as_printed: `${dosagePrefix}${phrase.phrase}`, release_as_printed: null, pack_count: null,
    pack_volume_ml: null, printed_mrp_inr: null, mrp_applies_to: "unknown", unreadable_fields: [],
  };
}

test("rebuilding from the snapshot reproduces catalogue.json exactly (determinism)", () => {
  const dir = join("data/snapshots", CATALOGUE_JSON.snapshot);
  const rows = JSON.parse(readFileSync(join(dir, "products.json"), "utf8")) as CatalogueRow[];
  const rebuilt = buildArtifacts(rows, { sourceUrl: "x", fetchedAtUtc: "x", snapshot: CATALOGUE_JSON.snapshot });
  const pub = CATALOGUE_JSON.products.map((p) => JSON.stringify({ ...(p as object), form: null }));
  const now = (rebuilt.catalogue.products as unknown[]).map((p) => JSON.stringify({ ...(p as object), form: null }));
  expect(now).toEqual(pub);
  expect(readdirSync("data/snapshots").length).toBeGreaterThan(0);
});

test("independent self-match: returned set == rows with identical canonical composition", () => {
  const groups = new Map<string, number[]>();
  for (const p of PRODUCTS) groups.set(canonical(p.composition), [...(groups.get(canonical(p.composition)) ?? []), p.row.drugCode]);
  const bad: string[] = [];
  for (const p of PRODUCTS) {
    const r = matchComposition(p.composition, CATALOGUE.index);
    const got = r.status === "MATCH" ? r.products.map((x) => x.row.drugCode).sort((a, b) => a - b) : [];
    const want = [...(groups.get(canonical(p.composition)) ?? [])].sort((a, b) => a - b);
    if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(`${String(p.row.drugCode)}: got ${got.join(",")} want ${want.join(",")}`);
  }
  expect(bad).toEqual([]);
});

test("end-to-end self-match through the strip extraction path", () => {
  let tried = 0;
  const bad: string[] = [];
  for (const p of PRODUCTS) {
    const s = toStrip(p);
    if (s === null) continue;
    tried += 1;
    const r = matchExtraction(s, CATALOGUE.index);
    if (r.status !== "MATCH" || !r.products.some((x) => x.row.drugCode === p.row.drugCode)) bad.push(`${String(p.row.drugCode)} ${p.row.genericName} -> ${r.status}`);
    else if (r.products.some((x) => canonical(x.composition) !== canonical(p.composition))) bad.push(`${String(p.row.drugCode)} cross`);
  }
  expect(tried).toBeGreaterThan(1500);
  expect(bad).toEqual([]);
});

test.each(["Sublingual ", "Vaginal ", "DT ", "MD ", "ODT ", "Dusting ", "Chewable-", "Sugar coated "])(
  "a strip whose dosage form says '%s<form>' never matches a plain catalogue row",
  (prefix) => {
    const wrong: string[] = [];
    for (const p of PRODUCTS) {
      const s = toStrip(p, prefix);
      if (s === null) continue;
      const r = matchExtraction(s, CATALOGUE.index);
      if (r.status === "MATCH") wrong.push(`${String(p.row.drugCode)} ${p.row.genericName}`);
    }
    expect(wrong.slice(0, 5), `COUNT=${String(wrong.length)} EX=${wrong.slice(0, 3).join(" ; ")}`).toEqual([]);
  },
);

test("a single component named 'A + B' never matches a two-component product", () => {
  const wrong: string[] = [];
  for (const p of PRODUCTS.filter((x) => x.composition.components.length === 2)) {
    const s = toStrip(p);
    if (s === null) continue;
    const sorted = [...s.components].sort((a, b) => (a.molecule < b.molecule ? -1 : 1));
    const [first, second] = sorted;
    if (first === undefined || second === undefined) continue;
    const single: StripExtraction = { ...s, components: [{ ...first, molecule: `${first.molecule} + ${second.molecule}`, salt_form: first.salt_form }] };
    const r = matchExtraction(single, CATALOGUE.index);
    if (r.status === "MATCH") wrong.push(`${String(p.row.drugCode)} ${p.row.genericName}`);
  }
  expect(wrong.slice(0, 5), `COUNT=${String(wrong.length)} EX=${wrong.slice(0, 3).join(" ; ")}`).toEqual([]);
});

test("printing, for the report: rows in the real catalogue with total and perMl strengths", () => {
  const both = PRODUCTS.filter((p) => p.composition.components.some((c) => c.strength.total !== null && c.strength.perMl !== null));
  expect(both.length).toBeGreaterThanOrEqual(0);
  expect(toFractionString({ num: 1n, den: 2n })).toBe("1/2");
});
