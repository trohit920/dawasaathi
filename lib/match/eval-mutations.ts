/**
 * @file Pure generators for matcher-level structured evaluation (not photos).
 * Turns a parsed composition into the strip extraction that denotes it, and applies
 * single-attribute mutations to every component (all salt forms, release classes,
 * dosage forms, dimensions, strength slots, look-alike molecules, film coat, seeded
 * added molecules). Every variant is round-trip checked: its strip must normalise to
 * exactly the expected composition, otherwise it is dropped and counted as skipped.
 */
import type { ExtractedComponent, StripExtraction } from "./extraction-types";
import { isInvalidInput, normaliseExtraction } from "./normalise-extraction";
import { mul, rational, toFractionString } from "./rational";
import { type Component, type Composition, DosageForm, type Rational, ReleaseType, type Strength } from "./types";
import { VOCAB, type Vocabulary } from "./vocab";

/** Negative mutation kinds; each changes exactly one attribute of one component or the form. */
export const MUTATION_KINDS = [
  "strength_x2", "strength_half", "salt_form", "release", "dosage_form", "film_coat", "drop_component",
  "add_component", "swap_strengths", "basis", "dimension", "strength_slot", "lookalike_molecule",
] as const;
/** A negative mutation kind. */
export type MutationKind = (typeof MUTATION_KINDS)[number];
/** Equivalence-preserving rewrites that must still match their source. */
export const POSITIVE_KINDS = ["unit_rescale", "volume_rescale"] as const;
/** A positive rewrite kind. */
export type PositiveKind = (typeof POSITIVE_KINDS)[number];

/** A strip input plus the composition it denotes. */
export interface Case {
  readonly strip: StripExtraction;
  readonly expected: Composition;
}

/** Inputs for mutations that draw from the catalogue. */
export interface MutationContext {
  readonly moleculePool: readonly string[];
  readonly seed: number;
}

/** Default context: a small handwritten pool (the CLI eval passes all catalogue molecules). */
export const DEFAULT_CONTEXT: MutationContext = { moleculePool: ["caffeine", "zolarin", "quentapride", "telvaprine"], seed: 42 };

const RELEASE_TEXT: Readonly<Record<ReleaseType, string | null>> = {
  [ReleaseType.IR]: null, [ReleaseType.SR]: "Sustained Release", [ReleaseType.ER]: "Extended Release", [ReleaseType.PR]: "Prolonged Release",
  [ReleaseType.CR]: "Controlled Release", [ReleaseType.MR]: "Modified Release", [ReleaseType.DR_GR]: "Gastro-resistant",
};
const UNIT_TEXT: Readonly<Record<Strength["dim"], string>> = { mass: "mg", iu: "IU", units: "units", percent_ww: "% w/w", percent_wv: "% w/v", percent_vv: "% v/v" };
const DIMENSION_SWAP: Readonly<Record<Strength["dim"], Strength["dim"]>> = { mass: "iu", iu: "mass", units: "iu", percent_ww: "percent_wv", percent_wv: "percent_ww", percent_vv: "percent_wv" };
const LOOKALIKES: Readonly<Record<string, string>> = {
  cetirizine: "levocetirizine", levocetirizine: "cetirizine", citalopram: "escitalopram", escitalopram: "citalopram",
  salbutamol: "levosalbutamol", levosalbutamol: "salbutamol", rabeprazole: "dexrabeprazole", dexrabeprazole: "rabeprazole",
  omeprazole: "esomeprazole", esomeprazole: "omeprazole", lansoprazole: "dexlansoprazole", dexlansoprazole: "lansoprazole",
  ofloxacin: "levofloxacin", levofloxacin: "ofloxacin", sulpiride: "levosulpiride", levosulpiride: "sulpiride",
};
const TEN = 10n;
const MAX_DECIMALS = 12;
const TWO = 2n;
const S_PREFIX = "s-";
const MIN_TO_DROP = 2;
const THOUSAND = 1000n;
const FIVE_ML = 5n;
const MULBERRY_A = 0x6d2b79f5;
const MULBERRY_B = 15;
const MULBERRY_C = 7;
const MULBERRY_D = 14;
const MULBERRY_E = 61;
const UINT32 = 4_294_967_296;

/** Exact decimal text of a terminating rational, or null when it does not terminate. */
export function decimalText(value: Rational): string | null {
  for (let places = 0; places <= MAX_DECIMALS; places += 1) {
    const scale = TEN ** BigInt(places);
    if ((value.num * scale) % value.den === 0n) {
      const digits = ((value.num * scale) / value.den).toString().padStart(places + 1, "0");
      return places === 0 ? digits : `${digits.slice(0, -places)}.${digits.slice(-places)}`;
    }
  }
  return null;
}

/** Deterministic pseudo-random number in [0, 1) for a seed (mulberry32). */
export function seededRandom(seed: number): number {
  let t = (seed + MULBERRY_A) | 0;
  t = Math.imul(t ^ (t >>> MULBERRY_B), t | 1);
  t ^= t + Math.imul(t ^ (t >>> MULBERRY_C), t | MULBERRY_E);
  return ((t ^ (t >>> MULBERRY_D)) >>> 0) / UINT32;
}

/** Strip component for a composition component, or null when not expressible. */
function toExtracted(c: Component, scaleUnit: "mg" | "g" | "mcg" = "mg", volumeMl = 1n): ExtractedComponent | null {
  const { total, perMl } = c.strength;
  const s = total ?? perMl;
  if (s === null || (total !== null && perMl !== null) || c.basis === "base_eq") {
    return null;
  }
  const factor = s.dim !== "mass" ? rational(1n) : scaleUnit === "g" ? rational(1n, THOUSAND) : scaleUnit === "mcg" ? rational(THOUSAND) : rational(1n);
  const amount = perMl === null ? mul(s.amount, factor) : mul(mul(s.amount, factor), rational(volumeMl));
  const value = decimalText(amount);
  if (value === null) {
    return null;
  }
  const strength = { strength_value: value, strength_unit: s.dim === "mass" ? scaleUnit : UNIT_TEXT[s.dim] };
  return {
    name_as_printed: c.molecule, molecule: c.molecule, salt_form: c.saltForm, ...strength,
    per_volume_value: perMl === null ? null : volumeMl.toString(), per_volume_unit: perMl === null ? null : "ml",
    eq_to: c.basis === "elemental" ? { molecule: `Elemental ${c.molecule}`, ...strength } : null,
    release_as_printed: RELEASE_TEXT[c.release],
  };
}

/** Strip extraction denoting a composition (optionally rescaled), or null when not expressible. */
export function toStrip(composition: Composition, vocab: Vocabulary = VOCAB, scaleUnit: "mg" | "g" | "mcg" = "mg", volumeMl = 1n): StripExtraction | null {
  const components = composition.components.map((c) => toExtracted(c, scaleUnit, volumeMl));
  const phrase = vocab.dosagePhrases.find((d) => d.form === composition.dosageForm && d.filmCoated === composition.filmCoated);
  if (phrase === undefined || components.some((c) => c === null)) {
    return null;
  }
  return {
    is_medicine_pack: true, composition_printed: true, brand_name: null, components: components.filter((c): c is ExtractedComponent => c !== null),
    dosage_form_as_printed: phrase.phrase, release_as_printed: null, pack_count: null, pack_volume_ml: null,
    printed_mrp_inr: null, mrp_applies_to: "unknown", unreadable_fields: [],
  };
}

/** Replace component i. */
function withComponent(c: Composition, i: number, next: Component): Composition {
  return { ...c, components: c.components.map((x, j) => (j === i ? next : x)) };
}

/** Scale every strength of one component. */
function scaled(c: Component, factor: Rational): Component {
  const f = (s: Strength | null): Strength | null => (s === null ? null : { ...s, amount: mul(s.amount, factor) });
  return { ...c, strength: { total: f(c.strength.total), perMl: f(c.strength.perMl) } };
}

/** All one-component variants produced by fn for every component index. */
function perComponent(c: Composition, fn: (x: Component) => readonly Component[]): Composition[] {
  return c.components.flatMap((x, i) => fn(x).map((next) => withComponent(c, i, next)));
}

/** Salt-form variants: every other vocabulary salt form, and toggling to or from unspecified. */
function saltVariants(x: Component, vocab: Vocabulary): Component[] {
  const salts = [null, ...[...vocab.saltForms].sort()];
  return salts.filter((s) => s !== x.saltForm).map((saltForm) => ({ ...x, saltForm }));
}

/** Swap the strength statements of components i and i + 1 when they differ. */
function swapPairs(c: Composition): Composition[] {
  const key = (x: Component): string => JSON.stringify([x.strength.total && toFractionString(x.strength.total.amount), x.strength.perMl && toFractionString(x.strength.perMl.amount)]);
  return c.components.slice(1).flatMap((second, k) => {
    const first = c.components[k];
    if (first === undefined || key(first) === key(second)) {
      return [];
    }
    return [{ ...c, components: c.components.map((x, j) => (j === k ? { ...x, strength: second.strength } : j === k + 1 ? { ...x, strength: first.strength } : x)) }];
  });
}

/** Strength-slot variant: total moves to per-ml and per-ml to total. */
function slotSwap(x: Component): Component[] {
  const { total, perMl } = x.strength;
  if ((total === null) === (perMl === null)) {
    return [];
  }
  return [{ ...x, strength: { total: perMl, perMl: total } }];
}

/** Dimension variant: mass and IU swap, percent bases swap. */
function dimensionSwap(x: Component): Component[] {
  const f = (s: Strength | null): Strength | null => (s === null ? null : { ...s, dim: DIMENSION_SWAP[s.dim] });
  return [{ ...x, strength: { total: f(x.strength.total), perMl: f(x.strength.perMl) } }];
}

/** Look-alike molecule variants: S-isomer toggle and distinct-name pairs. */
function lookalikes(x: Component): Component[] {
  const toggled = x.molecule.startsWith(S_PREFIX) ? x.molecule.slice(S_PREFIX.length) : `${S_PREFIX}${x.molecule}`;
  const pair = LOOKALIKES[x.molecule];
  return [toggled, ...(pair === undefined ? [] : [pair])].map((molecule) => ({ ...x, molecule }));
}

/** Seeded molecule from the pool that is not already in the composition. */
function addedComponent(c: Composition, ctx: MutationContext, salt: number): Composition[] {
  const present = new Set(c.components.map((x) => x.molecule));
  const pool = ctx.moleculePool.filter((m) => !present.has(m));
  const molecule = pool[Math.floor(seededRandom(ctx.seed + salt) * pool.length)];
  if (molecule === undefined) {
    return [];
  }
  const added: Component = { molecule, saltForm: null, strength: { total: { dim: "mass", amount: rational(TEN) }, perMl: null }, release: ReleaseType.IR, basis: "as_labelled" };
  return [{ ...c, components: [...c.components, added] }];
}

/** Raw composition-space variants for one kind (before round-trip filtering). */
function rawVariants(c: Composition, kind: MutationKind, vocab: Vocabulary, ctx: MutationContext, salt: number): Composition[] {
  switch (kind) {
    case "strength_x2":
      return perComponent(c, (x) => [scaled(x, rational(TWO))]);
    case "strength_half":
      return perComponent(c, (x) => [scaled(x, rational(1n, TWO))]);
    case "salt_form":
      return perComponent(c, (x) => saltVariants(x, vocab));
    case "release":
      return perComponent(c, (x) => Object.values(ReleaseType).filter((r) => r !== x.release).map((release) => ({ ...x, release })));
    case "dosage_form":
      return Object.values(DosageForm).filter((f) => f !== c.dosageForm).map((dosageForm) => ({ ...c, dosageForm, filmCoated: false }));
    case "film_coat":
      return c.dosageForm === DosageForm.Tablet ? [{ ...c, filmCoated: !c.filmCoated }] : [];
    case "drop_component":
      return c.components.length < MIN_TO_DROP ? [] : c.components.map((_, i) => ({ ...c, components: c.components.filter((__, j) => j !== i) }));
    case "add_component":
      return addedComponent(c, ctx, salt);
    case "swap_strengths":
      return swapPairs(c);
    case "basis":
      return perComponent(c, (x) => (x.basis === "as_labelled" ? [{ ...x, basis: "elemental" as const }] : x.basis === "elemental" ? [{ ...x, basis: "as_labelled" as const }] : []));
    case "dimension":
      return perComponent(c, dimensionSwap);
    case "strength_slot":
      return perComponent(c, slotSwap);
    case "lookalike_molecule":
      return perComponent(c, lookalikes);
  }
}

/** True when the strip normalises to exactly the expected composition. */
function roundTrips(strip: StripExtraction, expected: Composition, vocab: Vocabulary): boolean {
  const normalised = normaliseExtraction(strip, vocab);
  return !isInvalidInput(normalised) && canonicalComposition(normalised) === canonicalComposition(expected);
}

/** Every valid variant of one kind; variants that do not round-trip are dropped. */
export function mutatedCases(original: Composition, kind: MutationKind, vocab: Vocabulary = VOCAB, ctx: MutationContext = DEFAULT_CONTEXT, salt = 0): Case[] {
  const source = canonicalComposition(original);
  const cases: Case[] = [];
  for (const expected of rawVariants(original, kind, vocab, ctx, salt)) {
    const strip = toStrip(expected, vocab);
    if (strip !== null && canonicalComposition(expected) !== source && roundTrips(strip, expected, vocab)) {
      cases.push({ strip, expected });
    }
  }
  return cases;
}

/** First valid variant of one kind, or null when none applies. */
export function mutatedCase(original: Composition, kind: MutationKind, vocab: Vocabulary = VOCAB): Case | null {
  return mutatedCases(original, kind, vocab)[0] ?? null;
}

/** Equivalence-preserving rewrites (g or mcg instead of mg; per 5 ml instead of per 1 ml). */
export function positiveCases(original: Composition, kind: PositiveKind, vocab: Vocabulary = VOCAB): Case[] {
  const strips = kind === "unit_rescale" ? [toStrip(original, vocab, "g"), toStrip(original, vocab, "mcg")] : [toStrip(original, vocab, "mg", FIVE_ML)];
  return strips.filter((s): s is StripExtraction => s !== null && roundTrips(s, original, vocab)).map((strip) => ({ strip, expected: original }));
}

/** Independent canonical text of a composition: plain JSON, components sorted by code units. */
export function canonicalComposition(c: Composition): string {
  const strength = (s: Strength | null): string | null => (s === null ? null : `${s.dim}:${toFractionString(s.amount)}`);
  const parts = c.components
    .map((x) => JSON.stringify([x.molecule, x.saltForm, strength(x.strength.total), strength(x.strength.perMl), x.release, x.basis]))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return JSON.stringify([c.dosageForm, c.filmCoated, parts]);
}
