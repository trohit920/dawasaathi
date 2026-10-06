/**
 * @file Loads and validates the reviewed vocabulary files with zod at module load.
 * Every file carries reviewStatus "PENDING PHARMACIST REVIEW"; the loader exposes the
 * entries as lower-case lookup tables and the review status for the About page.
 */
import "./zod-config";
import { z } from "zod";
import { VocabularyError } from "./errors";
import { DosageForm, ReleaseType } from "./types";
import brandPrefixesJson from "./vocab/brand-prefixes.json";
import dosageFormsJson from "./vocab/dosage-forms.json";
import excipientMarkersJson from "./vocab/excipient-markers.json";
import ignorableJson from "./vocab/ignorable-annotations.json";
import releaseTermsJson from "./vocab/release-terms.json";
import allowlistJson from "./vocab/salt-form-allowlist.json";
import saltFormsJson from "./vocab/salt-forms.json";
import stereoJson from "./vocab/stereo-prefixes.json";
import synonymsJson from "./vocab/synonyms.json";
import typosJson from "./vocab/typos.json";
import basisJson from "./vocab/basis-equivalence.json";
import elementalJson from "./vocab/elemental-molecules.json";
import nonMoleculeJson from "./vocab/non-molecule-words.json";

const header = {
  reviewStatus: z.string().min(1),
  reviewedBy: z.string().nullable(),
  note: z.string(),
};

const stringListFile = z.strictObject({ ...header, entries: z.array(z.string().min(1)) });
const replacementFile = z.strictObject({
  ...header,
  entries: z.array(
    z.strictObject({
      from: z.string().min(1),
      to: z.string().min(1),
      kind: z.literal("wrapper").optional(),
    }),
  ),
});
const dosageFile = z.strictObject({
  ...header,
  entries: z.array(
    z.strictObject({
      phrase: z.string().min(1),
      form: z.enum(DosageForm),
      filmCoated: z.boolean().optional(),
    }),
  ),
});
const basisFile = z.strictObject({
  ...header,
  entries: z.array(z.strictObject({ molecule: z.string().min(1), saltForm: z.string().min(1), rule: z.string().min(1) })),
});
const releaseFile = z.strictObject({
  ...header,
  entries: z.array(z.strictObject({ phrase: z.string().min(1), release: z.enum(ReleaseType) })),
});

/** A dosage-form vocabulary entry. */
export interface DosagePhrase {
  readonly phrase: string;
  readonly form: DosageForm;
  readonly filmCoated: boolean;
}

/** The loaded, validated vocabulary. */
export interface Vocabulary {
  readonly typos: ReadonlyMap<string, string>;
  readonly synonyms: readonly { readonly from: string; readonly to: string }[];
  readonly wrappers: ReadonlySet<string>;
  readonly saltForms: ReadonlySet<string>;
  readonly dosagePhrases: readonly DosagePhrase[];
  readonly releasePhrases: readonly { readonly phrase: string; readonly release: ReleaseType }[];
  readonly excipientMarkers: readonly string[];
  readonly stereoPrefixes: readonly string[];
  readonly ignorableAnnotations: ReadonlySet<string>;
  readonly brandPrefixes: ReadonlySet<string>;
  readonly saltFormAllowlist: ReadonlySet<string>;
  readonly nonMoleculeWords: ReadonlySet<string>;
  readonly elementalMolecules: ReadonlySet<string>;
  /** Keys "molecule|saltForm" where a strip base_eq strength equals a catalogue as_labelled one. */
  readonly baseEqualsLabelled: ReadonlySet<string>;
  readonly reviewStatuses: Readonly<Record<string, string>>;
}

/** Validate one vocabulary file against its schema or throw VocabularyError. */
function parseFile<T>(name: string, schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new VocabularyError("VOCABULARY_INVALID", `${name}: ${result.error.message}`);
  }
  return result.data;
}

const byLengthDesc = (a: { phrase: string }, b: { phrase: string }): number =>
  b.phrase.length - a.phrase.length || a.phrase.localeCompare(b.phrase);

/** Lower-case every string. */
function lower(values: readonly string[]): string[] {
  return values.map((value) => value.toLowerCase());
}

/** Load typo and synonym tables. */
function loadReplacements(): Pick<Vocabulary, "typos" | "synonyms" | "wrappers"> {
  const typos = parseFile("typos.json", replacementFile, typosJson);
  const synonyms = parseFile("synonyms.json", replacementFile, synonymsJson);
  const plain = synonyms.entries.filter((entry) => entry.kind === undefined);
  return {
    typos: new Map(typos.entries.map((e) => [e.from.toLowerCase(), e.to])),
    synonyms: plain
      .map((e) => ({ from: e.from.toLowerCase(), to: e.to.toLowerCase() }))
      .sort((a, b) => b.from.length - a.from.length),
    wrappers: new Set(lower(synonyms.entries.filter((e) => e.kind === "wrapper").map((e) => e.from))),
  };
}

/** Load dosage-form and release phrase tables (longest phrase first). */
function loadForms(): Pick<Vocabulary, "dosagePhrases" | "releasePhrases"> {
  const dosage = parseFile("dosage-forms.json", dosageFile, dosageFormsJson);
  const release = parseFile("release-terms.json", releaseFile, releaseTermsJson);
  return {
    dosagePhrases: dosage.entries
      .map((e) => ({ phrase: e.phrase.toLowerCase(), form: e.form, filmCoated: e.filmCoated ?? false }))
      .sort(byLengthDesc),
    releasePhrases: release.entries
      .map((e) => ({ phrase: e.phrase.toLowerCase(), release: e.release }))
      .sort(byLengthDesc),
  };
}

/** Load the closed-world guard lists and the basis-equivalence rules. */
function loadGuards(): Pick<Vocabulary, "nonMoleculeWords" | "elementalMolecules" | "baseEqualsLabelled"> {
  const nonMolecule = parseFile("non-molecule-words.json", stringListFile, nonMoleculeJson);
  const elemental = parseFile("elemental-molecules.json", stringListFile, elementalJson);
  const basis = parseFile("basis-equivalence.json", basisFile, basisJson);
  return {
    nonMoleculeWords: new Set(lower(nonMolecule.entries)),
    elementalMolecules: new Set(lower(elemental.entries)),
    baseEqualsLabelled: new Set(basis.entries.map((e) => `${e.molecule.toLowerCase()}|${e.saltForm.toLowerCase()}`)),
  };
}

/** Load the plain string lists. */
function loadLists(): Omit<Vocabulary, "typos" | "synonyms" | "wrappers" | "dosagePhrases" | "releasePhrases" | "nonMoleculeWords" | "elementalMolecules" | "baseEqualsLabelled"> {
  const lists = {
    saltForms: parseFile("salt-forms.json", stringListFile, saltFormsJson),
    excipients: parseFile("excipient-markers.json", stringListFile, excipientMarkersJson),
    stereo: parseFile("stereo-prefixes.json", stringListFile, stereoJson),
    ignorable: parseFile("ignorable-annotations.json", stringListFile, ignorableJson),
    brands: parseFile("brand-prefixes.json", stringListFile, brandPrefixesJson),
    allowlist: parseFile("salt-form-allowlist.json", stringListFile, allowlistJson),
  };
  return {
    saltForms: new Set(lower(lists.saltForms.entries)),
    excipientMarkers: lower(lists.excipients.entries).sort((a, b) => b.length - a.length),
    stereoPrefixes: [...lists.stereo.entries].sort((a, b) => b.length - a.length),
    ignorableAnnotations: new Set(lower(lists.ignorable.entries)),
    brandPrefixes: new Set(lower(lists.brands.entries)),
    saltFormAllowlist: new Set(lower(lists.allowlist.entries)),
    reviewStatuses: Object.fromEntries(
      Object.entries(lists).map(([name, file]) => [name, file.reviewStatus]),
    ),
  };
}

/** Load and validate all vocabulary files; throws VocabularyError on any schema problem. */
export function loadVocabulary(): Vocabulary {
  return { ...loadReplacements(), ...loadForms(), ...loadLists(), ...loadGuards() };
}

/** The process-wide vocabulary, validated once at import. */
export const VOCAB: Vocabulary = loadVocabulary();
