/**
 * @file Converts a (user-confirmed) strip extraction into a Composition.
 * Closed world: every word in the dosage, release, molecule and salt fields must be
 * recognised by the reviewed vocabulary, otherwise the input is INVALID_INPUT; nothing
 * is silently dropped. Resolves "eq. to" (base_eq, or elemental for metal molecules).
 * Pure; never throws.
 */
import type { ExtractedComponent, StripExtraction } from "./extraction-types";
import { findDosageForms, findReleases, removeSpans } from "./lexicon";
import { decomposeName } from "./molecule";
import { nameProblem } from "./name-guard";
import { div, isPositive, parseDecimal, rational } from "./rational";
import { canonicalText } from "./text";
import { lacksVolumeBasis } from "./volume-basis";
import {
  type Component,
  type Composition,
  InvalidInputReason,
  ReleaseType,
  type StrengthBasis,
  type StrengthSet,
} from "./types";
import { canonicalUnit, isVolumeUnit, percentDimension, toStrength } from "./units";
import { VOCAB, type DosagePhrase, type Vocabulary } from "./vocab";

/** Rejection of a strip extraction as a matcher query. */
export interface InvalidInput {
  readonly status: "INVALID_INPUT";
  readonly reason: InvalidInputReason;
  readonly detail: string;
}

const ELEMENTAL_PREFIX = /^elemental\s+/u;
/** Separators or strengths that mean the molecule field holds more than one ingredient. */
const MULTI_INGREDIENT = /[+,/&;]|(?<![\p{L}])and(?![\p{L}])|(?<![\p{L}\p{N}])\d/u;

/** Build an INVALID_INPUT result. */
function invalid(reason: InvalidInputReason, detail: string): InvalidInput {
  return { status: "INVALID_INPUT", reason, detail };
}

/** Type guard for InvalidInput values. */
function isInvalid(value: unknown): value is InvalidInput {
  return typeof value === "object" && value !== null && "status" in value;
}

/** True when nothing but whitespace or punctuation remains. */
function isEmptyRest(text: string): boolean {
  return !/[\p{L}\p{N}]/u.test(text);
}

/** Parse a release field: the whole text must be exactly one known release phrase. */
function parseRelease(text: string | null, vocab: Vocabulary): ReleaseType | null | InvalidInput {
  if (text === null || text.trim() === "") {
    return null;
  }
  const canonical = canonicalText(text, vocab);
  const found = findReleases(canonical, vocab);
  const first = found[0];
  if (first === undefined || found.length > 1 || !isEmptyRest(removeSpans(canonical, found))) {
    return invalid(InvalidInputReason.UnknownRelease, text);
  }
  return first.value;
}

/** Dosage form and any release words printed with it. */
export interface DosageRead {
  readonly phrase: DosagePhrase;
  readonly release: ReleaseType | null;
}

/** Parse the dosage field: exactly one form phrase plus optional release words, nothing else. */
function parseDosage(text: string, vocab: Vocabulary): DosageRead | InvalidInput {
  const canonical = canonicalText(text, vocab);
  const forms = findDosageForms(canonical, vocab);
  const first = forms[0];
  if (first === undefined || forms.length > 1) {
    return invalid(InvalidInputReason.UnknownDosageForm, text);
  }
  const rest = removeSpans(canonical, forms);
  const releases = findReleases(rest, vocab);
  const distinct = new Set(releases.map((r) => r.value));
  if (distinct.size > 1 || !isEmptyRest(removeSpans(rest, releases))) {
    return invalid(distinct.size > 1 ? InvalidInputReason.UnknownRelease : InvalidInputReason.UnknownDosageForm, text);
  }
  return { phrase: first.value, release: [...distinct][0] ?? null };
}

/** Parse value, unit and optional per-volume into a StrengthSet. */
function parseStrength(value: string, unit: string, volumeValue: string | null, volumeUnit: string | null): StrengthSet | InvalidInput {
  const amount = parseDecimal(value);
  if (amount === null || !isPositive(amount)) {
    return invalid(InvalidInputReason.InvalidStrength, value);
  }
  const percent = unit.includes("%") ? percentDimension(unit) : null;
  const info = unit.includes("%") ? null : canonicalUnit(unit);
  if (percent === null && info === null) {
    return invalid(InvalidInputReason.UnknownUnit, unit);
  }
  const strength = info === null ? { dim: percent ?? "percent_ww", amount } : toStrength(amount, info);
  if (volumeValue === null && volumeUnit === null) {
    return { total: strength, perMl: null };
  }
  if (volumeUnit === null || !isVolumeUnit(volumeUnit)) {
    return invalid(InvalidInputReason.UnknownUnit, volumeUnit ?? "missing volume unit");
  }
  const volume = volumeValue === null ? rational(1n) : parseDecimal(volumeValue);
  if (volume === null || !isPositive(volume)) {
    return invalid(InvalidInputReason.InvalidStrength, volumeValue ?? "");
  }
  return { total: null, perMl: { dim: strength.dim, amount: div(strength.amount, volume) } };
}

/** Basis of an eq.-to statement; metal molecules are always elemental. */
function eqToBasis(component: ExtractedComponent, molecule: string, vocab: Vocabulary): StrengthBasis | InvalidInput {
  if (component.eq_to === null) {
    return "as_labelled";
  }
  const text = canonicalText(component.eq_to.molecule, vocab);
  const explicitElemental = ELEMENTAL_PREFIX.test(text);
  const eqMolecule = decomposeName(text.replace(ELEMENTAL_PREFIX, ""), vocab).molecule;
  if (eqMolecule !== molecule) {
    return invalid(InvalidInputReason.EqToMoleculeMismatch, `${component.eq_to.molecule} vs ${molecule}`);
  }
  return explicitElemental || vocab.elementalMolecules.has(molecule) ? "elemental" : "base_eq";
}

/** Decompose and validate the molecule and salt fields of one component. */
function parseName(component: ExtractedComponent, vocab: Vocabulary): { molecule: string; saltForm: string | null } | InvalidInput {
  const molecule = canonicalText(component.molecule, vocab);
  const salt = canonicalText(component.salt_form ?? "", vocab);
  if (molecule === "") {
    return invalid(InvalidInputReason.MissingMolecule, component.name_as_printed);
  }
  if (MULTI_INGREDIENT.test(molecule) || MULTI_INGREDIENT.test(salt) || nameProblem(`${molecule} ${salt}`, vocab) !== null) {
    return invalid(InvalidInputReason.MoleculeTextInvalid, component.molecule);
  }
  const joined = canonicalText(`${component.molecule} ${component.salt_form ?? ""}`, vocab);
  const name = decomposeName(joined, vocab);
  const saltConsumed = salt === "" || name.saltForm?.endsWith(salt) === true;
  if (!saltConsumed || name.molecule === "") {
    return invalid(saltConsumed ? InvalidInputReason.MissingMolecule : InvalidInputReason.UnknownSaltForm, component.salt_form ?? "");
  }
  return name;
}

/** Normalise one component. */
function normaliseComponent(component: ExtractedComponent, productRelease: ReleaseType | null, vocab: Vocabulary): Component | InvalidInput {
  const name = parseName(component, vocab);
  if (isInvalid(name)) {
    return name;
  }
  const basis = eqToBasis(component, name.molecule, vocab);
  const source = component.eq_to ?? component;
  const strength = parseStrength(source.strength_value, source.strength_unit, component.per_volume_value, component.per_volume_unit);
  const own = parseRelease(component.release_as_printed, vocab);
  if (isInvalid(basis) || isInvalid(strength) || isInvalid(own)) {
    return [basis, strength, own].find(isInvalid) ?? invalid(InvalidInputReason.InvalidStrength, "");
  }
  if (own !== null && productRelease !== null && own !== productRelease) {
    return invalid(InvalidInputReason.UnknownRelease, `${own} vs ${productRelease}`);
  }
  return { ...name, strength, release: own ?? productRelease ?? ReleaseType.IR, basis };
}

/** Reject packs that are not medicines, have no printed composition or no components. */
function precheck(extraction: StripExtraction): InvalidInput | null {
  if (!extraction.is_medicine_pack) {
    return invalid(InvalidInputReason.NotAMedicinePack, "not a medicine pack");
  }
  if (!extraction.composition_printed) {
    return invalid(InvalidInputReason.CompositionNotPrinted, "composition not printed");
  }
  return extraction.components.length === 0 ? invalid(InvalidInputReason.EmptyComponents, "no components") : null;
}

/** Normalise all components; the same molecule and salt form twice is rejected. */
function normaliseComponents(extraction: StripExtraction, productRelease: ReleaseType | null, vocab: Vocabulary): Component[] | InvalidInput {
  const components: Component[] = [];
  for (const raw of extraction.components) {
    const component = normaliseComponent(raw, productRelease, vocab);
    if (isInvalid(component)) {
      return component;
    }
    if (components.some((c) => c.molecule === component.molecule && c.saltForm === component.saltForm)) {
      return invalid(InvalidInputReason.DuplicateComponent, component.molecule);
    }
    components.push(component);
  }
  return components;
}

/** Normalise a strip extraction into a Composition, or explain why it is not a valid query. */
export function normaliseExtraction(extraction: StripExtraction, vocab: Vocabulary = VOCAB): Composition | InvalidInput {
  const pre = precheck(extraction);
  const dosage = pre ?? parseDosage(extraction.dosage_form_as_printed, vocab);
  if (isInvalid(dosage)) {
    return dosage;
  }
  const stated = parseRelease(extraction.release_as_printed, vocab);
  if (isInvalid(stated)) {
    return stated;
  }
  if (stated !== null && dosage.release !== null && stated !== dosage.release) {
    return invalid(InvalidInputReason.UnknownRelease, `${stated} vs ${dosage.release}`);
  }
  const productRelease = stated ?? dosage.release;
  const components = normaliseComponents(extraction, productRelease, vocab);
  if (isInvalid(components)) {
    return components;
  }
  const noVolume = components.find((c) => lacksVolumeBasis(c, dosage.phrase.form));
  if (noVolume !== undefined) {
    return invalid(InvalidInputReason.VolumeBasisMissing, noVolume.molecule);
  }
  return { components, dosageForm: dosage.phrase.form, filmCoated: dosage.phrase.filmCoated, release: productRelease ?? ReleaseType.IR };
}

/** Exported parsers for the confirm-screen reading (same closed-world rules). */
export const parsers = {
  release: (text: string | null, vocab: Vocabulary = VOCAB): ReleaseType | null | InvalidInput => parseRelease(text, vocab),
  dosage: (text: string, vocab: Vocabulary = VOCAB): DosageRead | InvalidInput => parseDosage(text, vocab),
  name: (component: ExtractedComponent, vocab: Vocabulary = VOCAB): { molecule: string; saltForm: string | null } | InvalidInput => parseName(component, vocab),
  strength: (value: string, unit: string): StrengthSet | InvalidInput => parseStrength(value, unit, null, null),
  isInvalid,
};

/** Type guard: true when normaliseExtraction rejected the input. */
export function isInvalidInput(value: Composition | InvalidInput): value is InvalidInput {
  return isInvalid(value);
}
