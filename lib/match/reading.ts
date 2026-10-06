/**
 * @file The confirm-screen reading (pure): the canonical form a person sees, edits and
 * confirms, and the only input the app's matcher path accepts. Product-level release
 * words are folded into each component at import, so every release that is matched is
 * shown on that component; "eq. to" is explicit and editable; the dosage form is a
 * vocabulary value; strip prices are explicit fields. `readingToComposition` rebuilds a
 * StripExtraction with no product-level release and runs the closed-world normaliser.
 */
import type { ExtractedComponent, StripExtraction } from "./extraction-types";
import { type InvalidInput, isInvalidInput, normaliseExtraction, parsers } from "./normalise-extraction";
import { div } from "./rational";
import { type Composition, type DosageForm, InvalidInputReason, type Rational, ReleaseType } from "./types";
import { VOCAB, type Vocabulary } from "./vocab";

/** An "equivalent to" strength (the matched strength when present). */
export interface ReadingEqTo {
  readonly molecule: string;
  readonly value: string;
  readonly unit: string;
}

/** One confirmed ingredient. */
export interface ReadingComponent {
  readonly molecule: string;
  readonly saltForm: string | null;
  /** Strength as printed for the salt. Matched only when there is no eqTo. */
  readonly value: string;
  readonly unit: string;
  /** Millilitres the strength is stated per (null: per unit). */
  readonly perVolumeMl: string | null;
  readonly eqTo: ReadingEqTo | null;
  /** False after the salt strength is edited until the eqTo strength is checked again. */
  readonly eqToChecked: boolean;
  /** Always explicit: never inherited from a hidden product-level field. */
  readonly release: ReleaseType;
}

/** Strip price fields used for the saving (all confirmed on S4). */
export interface ReadingPrice {
  readonly mrp: string | null;
  readonly appliesTo: "pack" | "unit" | "unknown";
  readonly packCount: string | null;
  readonly packVolumeMl: string | null;
}

/** The whole reading. */
export interface Reading {
  readonly isMedicinePack: boolean;
  readonly compositionPrinted: boolean;
  readonly components: readonly ReadingComponent[];
  readonly dosage: { readonly form: DosageForm; readonly filmCoated: boolean } | null;
  /** The dosage text as printed, for reference only (never matched). */
  readonly dosagePrinted: string;
  readonly price: ReadingPrice;
}

/** A problem that blocks confirmation, with the field it belongs to. */
export interface ReadingProblem {
  readonly field: string;
  readonly reason: InvalidInputReason;
}

/** Ratios above these ask the user to look again (hint only, never a block). */
export const MAX_ELEMENTAL_RATIO = 15;
export const MAX_BASE_RATIO = 3;
/** Fields set on import from a hidden or conflicting source, for the "check" hint. */
const RELEASE_HINT = "release";

/** First vocabulary phrase for a release type (IR is "not stated"). */
export function releasePhrase(release: ReleaseType, vocab: Vocabulary = VOCAB): string | null {
  return release === ReleaseType.IR ? null : (vocab.releasePhrases.find((p) => p.release === release)?.phrase ?? null);
}

/** First vocabulary phrase for a dosage form. */
export function dosagePhrase(form: DosageForm, filmCoated: boolean, vocab: Vocabulary = VOCAB): string | null {
  return vocab.dosagePhrases.find((p) => p.form === form && p.filmCoated === filmCoated)?.phrase ?? null;
}

/** Every dosage choice the vocabulary knows (one per form and film coat). */
export function dosageChoices(vocab: Vocabulary = VOCAB): { form: DosageForm; filmCoated: boolean; phrase: string }[] {
  const seen = new Set<string>();
  return vocab.dosagePhrases.filter((p) => { const k = `${p.form}|${String(p.filmCoated)}`; if (seen.has(k)) return false; seen.add(k); return true; }).map((p) => ({ form: p.form, filmCoated: p.filmCoated, phrase: p.phrase }));
}

/** Display form of a canonical name ("s-amlodipine besilate" to "S-Amlodipine Besilate"); matching re-canonicalises it. */
export function titleCase(text: string): string {
  return text.replace(/(^|[\s(-])(\p{Ll})/gu, (_m, lead: string, ch: string) => `${lead}${ch.toUpperCase()}`);
}

/** Release of a value, or null when invalid or absent. */
function releaseOf(text: string | null, vocab: Vocabulary): ReleaseType | null {
  const r = parsers.release(text, vocab);
  return r === null || parsers.isInvalid(r) ? null : r;
}

/** Import one component; product release is folded in when the component states none. */
function importComponent(c: ExtractedComponent, product: ReleaseType | null, vocab: Vocabulary): { component: ReadingComponent; releaseHint: boolean } {
  const own = releaseOf(c.release_as_printed, vocab);
  const name = parsers.name(c, vocab);
  const canonical = parsers.isInvalid(name) ? { molecule: c.molecule, saltForm: c.salt_form } : { molecule: titleCase(name.molecule), saltForm: name.saltForm === null ? null : titleCase(name.saltForm) };
  const eqTo = c.eq_to === null ? null : { molecule: c.eq_to.molecule, value: c.eq_to.strength_value, unit: c.eq_to.strength_unit };
  const conflict = own !== null && product !== null && own !== product;
  const unreadable = c.release_as_printed !== null && own === null;
  return {
    component: { ...canonical, value: c.strength_value, unit: c.strength_unit, perVolumeMl: c.per_volume_unit === null && c.per_volume_value === null ? null : (c.per_volume_value ?? "1"), eqTo, eqToChecked: true, release: own ?? product ?? ReleaseType.IR },
    releaseHint: conflict || unreadable || (own === null && product !== null),
  };
}

/** Build the reading from a model or demo extraction, plus fields to highlight. */
export function readingFromExtraction(x: StripExtraction, vocab: Vocabulary = VOCAB): { reading: Reading; hintFields: string[] } {
  const dosage = parsers.dosage(x.dosage_form_as_printed, vocab);
  const dosageRead = parsers.isInvalid(dosage) ? null : dosage;
  const product = releaseOf(x.release_as_printed, vocab) ?? dosageRead?.release ?? null;
  const imported = x.components.map((c) => importComponent(c, product, vocab)).map((r) => ({ ...r, component: { ...r.component, eqToChecked: !eqToUnusual(r.component, vocab) } }));
  const hintFields = imported.flatMap((r, i) => (r.releaseHint ? [`components.${String(i)}.${RELEASE_HINT}`] : []));
  if (dosageRead === null) hintFields.push("dosage");
  return {
    reading: {
      isMedicinePack: x.is_medicine_pack,
      compositionPrinted: x.composition_printed,
      components: imported.map((r) => r.component),
      dosage: dosageRead === null ? null : { form: dosageRead.phrase.form, filmCoated: dosageRead.phrase.filmCoated },
      dosagePrinted: x.dosage_form_as_printed,
      price: { mrp: x.printed_mrp_inr, appliesTo: x.mrp_applies_to, packCount: x.pack_count === null ? null : String(x.pack_count), packVolumeMl: x.pack_volume_ml },
    },
    hintFields,
  };
}

/** Mass-or-unit amount of a value and unit, or null when unparseable. */
function amountOf(value: string, unit: string): { dim: string; amount: Rational } | null {
  const s = parsers.strength(value, unit);
  return parsers.isInvalid(s) || s.total === null ? null : s.total;
}

/** Salt-to-eq ratio of a component, or null when not comparable (same dimension needed). */
function eqRatio(c: ReadingComponent): Rational | null {
  if (c.eqTo === null) return null;
  const salt = amountOf(c.value, c.unit);
  const eq = amountOf(c.eqTo.value, c.eqTo.unit);
  if (salt === null || eq?.dim !== salt.dim) return null;
  return div(salt.amount, eq.amount);
}

/** Self-contradictory: the "equivalent to" amount is larger than the salt it is part of. Blocks confirmation. */
export function eqToInconsistent(c: ReadingComponent): boolean {
  const ratio = eqRatio(c);
  return ratio !== null && ratio.num < ratio.den;
}

/**
 * Unusual but possible: the salt is many times the equivalent amount. The component is
 * left unchecked (confirm blocked) until the user explicitly confirms the matched strength. Bounds by basis: elemental metal salts are heavy (calcium gluconate
 * is about 10.7x elemental calcium, ferrous gluconate about 8.6x iron); base-equivalent
 * salts rarely exceed 3x (besilate 1.39x, hydrochloride about 1.1x).
 */
export function eqToUnusual(c: ReadingComponent, vocab: Vocabulary = VOCAB): boolean {
  const ratio = eqRatio(c);
  if (ratio === null || ratio.num < ratio.den) return false;
  const cap = basisOf(c, vocab) === "elemental" ? MAX_ELEMENTAL_RATIO : MAX_BASE_RATIO;
  return ratio.num > ratio.den * BigInt(cap);
}

/** Problems that block confirmation. */
export function readingProblems(r: Reading): ReadingProblem[] {
  const problems: ReadingProblem[] = r.components.flatMap((c, i) => [
    ...(eqToInconsistent(c) ? [{ field: `components.${String(i)}.eqTo`, reason: InvalidInputReason.EqToInconsistent }] : []),
    ...(c.eqTo !== null && !c.eqToChecked ? [{ field: `components.${String(i)}.eqTo`, reason: InvalidInputReason.EqToUnchecked }] : []),
  ]);
  return r.dosage === null ? [...problems, { field: "dosage", reason: InvalidInputReason.DosageFormMissing }] : problems;
}

/** One reading component back as an extracted component with only explicit fields. */
function toExtracted(c: ReadingComponent, vocab: Vocabulary): ExtractedComponent {
  return {
    name_as_printed: `${c.molecule} ${c.saltForm ?? ""}`.trim(),
    molecule: c.molecule,
    salt_form: c.saltForm,
    strength_value: c.value,
    strength_unit: c.unit,
    per_volume_value: c.perVolumeMl,
    per_volume_unit: c.perVolumeMl === null ? null : "ml",
    eq_to: c.eqTo === null ? null : { molecule: c.eqTo.molecule, strength_value: c.eqTo.value, strength_unit: c.eqTo.unit },
    release_as_printed: releasePhrase(c.release, vocab),
  };
}

/** The confirmed reading as the matcher query, or why it cannot be used. */
export function readingToComposition(r: Reading, vocab: Vocabulary = VOCAB): Composition | InvalidInput {
  const problem = readingProblems(r)[0];
  if (problem !== undefined) return { status: "INVALID_INPUT", reason: problem.reason, detail: problem.field };
  const phrase = r.dosage === null ? null : dosagePhrase(r.dosage.form, r.dosage.filmCoated, vocab);
  if (phrase === null) return { status: "INVALID_INPUT", reason: InvalidInputReason.DosageFormMissing, detail: "dosage" };
  const extraction: StripExtraction = {
    is_medicine_pack: r.isMedicinePack,
    composition_printed: r.compositionPrinted,
    brand_name: null,
    components: r.components.map((c) => toExtracted(c, vocab)),
    dosage_form_as_printed: phrase,
    release_as_printed: null,
    pack_count: null,
    pack_volume_ml: null,
    printed_mrp_inr: null,
    mrp_applies_to: "unknown",
    unreadable_fields: [],
  };
  return normaliseExtraction(extraction, vocab);
}

/** Re-export for callers that only hold a reading result. */
export { isInvalidInput };

/**
 * Apply an edit to one component: changing the salt strength unchecks eq.-to; editing
 * eq.-to checks it, unless the ratio is unusual. Only an explicit `{ eqToChecked: true }`
 * (the "matched strength is correct" tap) checks an unusual ratio.
 */
export function editComponent(r: Reading, index: number, patch: Partial<ReadingComponent>): Reading {
  return {
    ...r,
    components: r.components.map((c, i) => {
      if (i !== index) return c;
      const saltChanged = (patch.value !== undefined && patch.value !== c.value) || (patch.unit !== undefined && patch.unit !== c.unit);
      const explicitCheck = patch.eqToChecked === true && Object.keys(patch).length === 1;
      const eqTouched = "eqTo" in patch || patch.eqToChecked === true;
      const checked = eqTouched ? true : saltChanged && c.eqTo !== null ? false : c.eqToChecked;
      const next = { ...c, ...patch, eqToChecked: checked };
      // An unusual salt-to-eq ratio stays unchecked after any edit, until the user taps "The matched strength is correct".
      return explicitCheck ? next : { ...next, eqToChecked: checked && !eqToUnusual(next) };
    }),
  };
}

const COMPONENT_FIELD: Readonly<Record<string, string>> = {
  molecule: "molecule", name_as_printed: "molecule", salt_form: "saltForm", strength_value: "value", strength_unit: "unit",
  per_volume_value: "perVolumeMl", per_volume_unit: "perVolumeMl", eq_to: "eqTo", release_as_printed: "release",
};
const TOP_FIELD: Readonly<Record<string, string>> = {
  printed_mrp_inr: "price.mrp", mrp_applies_to: "price.appliesTo", pack_count: "price.packCount", pack_volume_ml: "price.packVolumeMl", dosage_form_as_printed: "dosage",
};

/** Map a server hint (extraction field names) onto reading field ids. */
export function readingHintFields(hints: readonly { readonly componentIndex: number | null; readonly field: string }[], componentCount: number): string[] {
  return hints.flatMap((h) => {
    if (h.componentIndex !== null) return [`components.${String(h.componentIndex)}.${COMPONENT_FIELD[h.field] ?? h.field}`];
    if (h.field === "release_as_printed") return Array.from({ length: componentCount }, (_v, i) => `components.${String(i)}.release`);
    const top = TOP_FIELD[h.field];
    if (top !== undefined) return [top];
    const [, index, field] = /^components\.(\d+)\.(\w+)$/u.exec(h.field) ?? [];
    return index === undefined || field === undefined ? [h.field] : [`components.${index}.${COMPONENT_FIELD[field] ?? field}`];
  });
}

/** Basis the matcher will use for a component (shown on S4 as "as base" or "as elemental"). */
export function basisOf(c: ReadingComponent, vocab: Vocabulary = VOCAB): "as_labelled" | "base_eq" | "elemental" {
  if (c.eqTo === null) return "as_labelled";
  const explicit = /^\s*elemental\s/iu.test(c.eqTo.molecule);
  return explicit || vocab.elementalMolecules.has(c.molecule.trim().toLowerCase()) ? "elemental" : "base_eq";
}

/** A blank ingredient for "add ingredient". */
export const BLANK_READING_COMPONENT: ReadingComponent = { molecule: "", saltForm: null, value: "", unit: "mg", perVolumeMl: null, eqTo: null, eqToChecked: true, release: ReleaseType.IR };

/** The confirmed strip price as the pricing input (an unparseable pack count is treated as absent). */
export function brandedPriceOf(p: ReadingPrice): { mrpInr: string | null; appliesTo: ReadingPrice["appliesTo"]; packCount: number | null; packVolumeMl: string | null } {
  const count = p.packCount === null ? Number.NaN : Number(p.packCount);
  return { mrpInr: p.mrp, appliesTo: p.appliesTo, packCount: Number.isInteger(count) && count > 0 ? count : null, packVolumeMl: p.packVolumeMl };
}
