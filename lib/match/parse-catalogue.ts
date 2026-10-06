/**
 * @file Catalogue name parser: one Jan Aushadhi row to a ParsedProduct or NotParseable.
 * Pipeline: normalise (N1-N5), exclude surgical rows and kits, detect a wrapper (F8),
 * take the dosage form and product-level release, classify parentheticals (F9-F12),
 * parse components (F1-F5) and label the grammar form. Never throws on data.
 */
import { annotate, isIssue, type ParseIssue, topLevelParens } from "./grammar-annotations";
import { type ComponentsShape, parseComponents } from "./grammar-components";
import { findDosageForms, findReleases, type Found, removeSpans } from "./lexicon";
import { STRENGTH_PATTERN } from "./strength";
import { canonicalText } from "./text";
import { lacksVolumeBasis } from "./volume-basis";
import {
  type CatalogueRow,
  type Component,
  type Composition,
  DosageForm,
  type GrammarForm,
  type NotParseable,
  NotParseableReason,
  type ParsedProduct,
  ReleaseType,
} from "./types";
import { VOCAB, type DosagePhrase, type Vocabulary } from "./vocab";

/** Group name of non-medicine rows, excluded from matching. */
export const SURGICAL_GROUP = "Surgical & Medical Consumables";
const KIT = /(?<![\p{L}])(?:combi\s?pack|combi\s?kit|combipack|kit)(?![\p{L}])/u;
const TRAILING_PERIOD = /\s*\.\s*$/u;
const MULTIVITAMIN = /(?<![\p{L}])(?:multivitamins?|multi-vitamins?|b complex|b-complex)(?![\p{L}])/u;

interface Sections {
  readonly components: string;
  readonly outer: string;
  readonly wrapper: boolean;
}

/** Blank out parenthesised spans so top-level phrases can be found. */
function maskParens(text: string): string {
  const spans = topLevelParens(text) ?? [];
  let masked = text;
  for (const span of spans) {
    masked = masked.slice(0, span.start) + " ".repeat(span.end - span.start) + masked.slice(span.end);
  }
  return masked;
}

/** True when the text before a parenthesis is a known wrapper or brand prefix. */
function isWrapperPrefix(prefix: string, vocab: Vocabulary): boolean {
  const first = prefix.split(" ")[0] ?? "";
  if (vocab.brandPrefixes.has(first)) {
    return true;
  }
  const withoutForms = removeSpans(prefix, findDosageForms(prefix, vocab));
  return vocab.wrappers.has(withoutForms);
}

/** F8: "Co-trimoxazole (A 200mg and B 40mg per 5ml) Oral Suspension" style names. */
export function splitWrapper(text: string, vocab: Vocabulary = VOCAB): Sections {
  for (const span of topLevelParens(text) ?? []) {
    const inner = text.slice(span.start + 1, span.end - 1);
    const prefix = text.slice(0, span.start).trim();
    if (new RegExp(STRENGTH_PATTERN.source, "u").test(inner) && prefix !== "" && isWrapperPrefix(prefix, vocab)) {
      return { components: inner, outer: `${prefix} ${text.slice(span.end)}`.trim(), wrapper: true };
    }
  }
  return { components: text, outer: text, wrapper: false };
}

interface DosageInfo {
  readonly phrase: DosagePhrase;
  readonly release: ReleaseType | null;
  readonly remaining: string;
  readonly strengthFirst: boolean;
}

/** Release phrase immediately before the dosage form, if any. */
function productRelease(text: string, dosage: Found<DosagePhrase>, vocab: Vocabulary): Found<ReleaseType> | null {
  const before = text.slice(0, dosage.start).trimEnd();
  const found = findReleases(before, vocab).filter((r) => r.end === before.length);
  return found[found.length - 1] ?? null;
}

/** Find the single dosage form and product-level release; remove them from the text. */
function takeDosage(text: string, vocab: Vocabulary): DosageInfo | ParseIssue {
  const masked = maskParens(text);
  const forms = findDosageForms(masked, vocab);
  const distinct = new Set(forms.map((f) => `${f.value.form}:${String(f.value.filmCoated)}`));
  const first = forms[0];
  if (first === undefined) {
    return { reason: NotParseableReason.UnknownDosageForm, detail: text };
  }
  if (distinct.size > 1 || forms.length > 1) {
    return { reason: NotParseableReason.MultipleDosageForms, detail: [...distinct].join(",") };
  }
  const release = productRelease(masked, first, vocab);
  const spans = release === null ? [first] : [first, release];
  const firstStrength = new RegExp(STRENGTH_PATTERN.source, "u").exec(masked);
  return {
    phrase: first.value,
    release: release?.value ?? null,
    remaining: removeSpans(text, spans),
    strengthFirst: firstStrength !== null && firstStrength.index < first.start,
  };
}

/** Inside a wrapper, drop restatements of the outer dosage form; any other form is an issue. */
function wrapperBody(inner: string, outer: DosagePhrase, vocab: Vocabulary): string | ParseIssue {
  const forms = findDosageForms(maskParens(inner), vocab);
  if (forms.some((f) => f.value.form !== outer.form)) {
    return { reason: NotParseableReason.MultipleDosageForms, detail: inner };
  }
  return removeSpans(inner, forms);
}

/** Apply '(Dispersible)' and '(Chewable)' modifiers to a plain tablet. */
function applyModifiers(base: DosageForm, modifiers: readonly string[]): DosageForm | ParseIssue {
  if (modifiers.length === 0) {
    return base;
  }
  if (base !== DosageForm.Tablet || modifiers.length > 1) {
    return { reason: NotParseableReason.UnsupportedSyntax, detail: `modifier on ${base}` };
  }
  return modifiers[0] === "dispersible" ? DosageForm.DispersibleTablet : DosageForm.ChewableTablet;
}

/** Solid unit-dose forms, where a per-unit mass above the cap is a source-data error. */
const SOLID_FORMS: ReadonlySet<DosageForm> = new Set([
  DosageForm.Tablet, DosageForm.DispersibleTablet, DosageForm.ChewableTablet, DosageForm.OrallyDisintegrating,
  DosageForm.EffervescentTablet, DosageForm.Capsule, DosageForm.SoftGelatinCapsule, DosageForm.SublingualTablet,
]);
/** Largest plausible active mass per tablet or capsule, in mg (4 g). */
const MAX_SOLID_UNIT_MG = 4000n;

/** Flag implausible per-unit masses (for example "Pepsin 12.50g" capsules) for data review. */
function implausibleStrength(components: readonly Component[], form: DosageForm): ParseIssue | null {
  if (!SOLID_FORMS.has(form)) {
    return null;
  }
  const bad = components.find((c) => c.strength.total?.dim === "mass" && c.strength.total.amount.num > MAX_SOLID_UNIT_MG * c.strength.total.amount.den);
  return bad === undefined ? null : { reason: NotParseableReason.ImplausibleStrength, detail: bad.molecule };
}

/** Label the grammar form from the parse shape. */
export function grammarForm(shape: ComponentsShape, wrapper: boolean, modified: boolean, strengthFirst: boolean): GrammarForm {
  if (wrapper) {
    return "F8";
  }
  if (shape.chunkCount > 1) {
    if (shape.group === "slash") {
      return "F3";
    }
    if (shape.group === "plus") {
      return "F4";
    }
    if (shape.perChunkParen) {
      return "F3b";
    }
    return shape.usedPlus ? "F2b" : "F2";
  }
  if (modified) {
    return "F1c";
  }
  return strengthFirst ? "F1b" : "F1";
}

/** Build a NotParseable result. */
function notParseable(row: CatalogueRow, issue: ParseIssue): NotParseable {
  return { kind: "not_parseable", row, reason: issue.reason, detail: issue.detail };
}

/** Exclusions decided before parsing: surgical group, kits, rows without digits. */
function precheck(row: CatalogueRow, text: string): ParseIssue | null {
  if (row.groupName === SURGICAL_GROUP) {
    return { reason: NotParseableReason.SurgicalGroup, detail: row.groupName };
  }
  if (KIT.test(text)) {
    return { reason: NotParseableReason.Kit, detail: text };
  }
  if (!/\d/u.test(text)) {
    const multivitamin = MULTIVITAMIN.test(text);
    const reason = multivitamin ? NotParseableReason.MultivitaminWithoutStrengths : NotParseableReason.NoStrength;
    return { reason, detail: text };
  }
  return null;
}

/** Parse one catalogue row. */
export function parseCatalogueRow(row: CatalogueRow, vocab: Vocabulary = VOCAB): ParsedProduct | NotParseable {
  const text = canonicalText(row.genericName, vocab).replace(TRAILING_PERIOD, "");
  const pre = precheck(row, text);
  if (pre !== null) {
    return notParseable(row, pre);
  }
  const sections = splitWrapper(text, vocab);
  const dosage = takeDosage(sections.wrapper ? sections.outer : text, vocab);
  if (isIssue(dosage)) {
    return notParseable(row, dosage);
  }
  const body = sections.wrapper ? wrapperBody(sections.components, dosage.phrase, vocab) : dosage.remaining;
  if (isIssue(body)) {
    return notParseable(row, body);
  }
  const annotated = annotate(body, vocab);
  if (isIssue(annotated)) {
    return notParseable(row, annotated);
  }
  const form = applyModifiers(dosage.phrase.form, annotated.modifiers);
  if (isIssue(form)) {
    return notParseable(row, form);
  }
  const shape = parseComponents(annotated.text, annotated.annotations, dosage.release, vocab);
  if (isIssue(shape)) {
    return notParseable(row, shape);
  }
  if (MULTIVITAMIN.test(text) && shape.components.length === 0) {
    return notParseable(row, { reason: NotParseableReason.MultivitaminWithoutStrengths, detail: text });
  }
  const implausible = implausibleStrength(shape.components, form);
  if (implausible !== null) {
    return notParseable(row, implausible);
  }
  const noVolume = shape.components.find((c) => lacksVolumeBasis(c, form));
  if (noVolume !== undefined) {
    return notParseable(row, { reason: NotParseableReason.VolumeBasisMissing, detail: noVolume.molecule });
  }
  const composition: Composition = {
    components: shape.components,
    dosageForm: form,
    filmCoated: dosage.phrase.filmCoated,
    release: dosage.release ?? ReleaseType.IR,
  };
  const label = grammarForm(shape, sections.wrapper, annotated.modifiers.length > 0, dosage.strengthFirst);
  return { kind: "parsed", row, form: label, composition };
}
