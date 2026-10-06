/**
 * @file Turns the component part of a catalogue name into Components (forms F1-F5).
 * Splits on ",", "and", "&" and "+", assigns grouped values ("(0.5/20 Mg)",
 * "(200mg + 50mg)") in order, applies a trailing "per 5ml" to every component, and
 * decomposes each name into molecule and salt form.
 */
import { type Annotation, isIssue, type ParseIssue, PH_CLOSE, PH_OPEN } from "./grammar-annotations";
import { type ChunkParse, parseChunk, strengthIssue } from "./grammar-chunk";
import { findDosageForms, findReleases, removeSpans } from "./lexicon";
import { decomposeName } from "./molecule";
import { nameProblem } from "./name-guard";
import { parseSingleStrength, parseValueGroup, phraseToSet, type StrengthPhrase } from "./strength";
import { type Component, NotParseableReason, ReleaseType, type StrengthSet } from "./types";
import type { Vocabulary } from "./vocab";

const SEPARATOR = /\s*,\s*|\s+and\s+|\s*&\s*|\s*\+\s*/u;
const INLINE_GROUP =
  /(?<![\p{L}\p{N}.])\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)+\s*(?:(?:mg|mcg|gms?|g|iu|units?)(?![\p{L}])|%\s*(?:[wv]\s*\/\s*[wv])?)/gu;

/** A trailing "per 5ml" is only shared when there are at least two components. */
const MIN_COMPONENTS_FOR_TRAILING_VOLUME = 2;

/** Characters allowed in an ingredient name (letters, digits, hyphen, space, apostrophe). */
const NAME_CHARS = /^[\p{L}\p{N}][\p{L}\p{N}\s'-]*$/u;

/** Structural facts used to label the grammar form. */
export interface ComponentsShape {
  readonly components: readonly Component[];
  readonly chunkCount: number;
  readonly usedPlus: boolean;
  readonly group: "slash" | "plus" | null;
  readonly perChunkParen: boolean;
}

/** Replace inline value groups such as '0.5/20 mg' by placeholders. */
function extractInlineGroups(text: string, annotations: Annotation[]): string {
  return text.replace(INLINE_GROUP, (match) => {
    annotations.push({ kind: "strengths", text: match });
    return ` ${PH_OPEN}${String(annotations.length - 1)}${PH_CLOSE} `;
  });
}

interface Assigned {
  readonly phrases: readonly (readonly StrengthPhrase[])[];
  readonly group: "slash" | "plus" | null;
}

/** Assign a grouped value list (F3, F4) to the chunks in order, or null when absent. */
function assignGroup(chunks: readonly ChunkParse[]): Assigned | ParseIssue | null {
  const owners = chunks.filter((c) => c.parenStrengths.some((t) => parseValueGroup(t) !== null));
  const owner = owners[0];
  if (owner === undefined) {
    return null;
  }
  const text = owner.parenStrengths[0] ?? "";
  const values = parseValueGroup(text);
  if (typeof values === "string") {
    return strengthIssue(values, text);
  }
  const othersEmpty = chunks.every((c) => c === owner || (c.inline.length === 0 && c.parenStrengths.length === 0));
  if (values === null || owners.length > 1 || owner.inline.length > 0 || !othersEmpty) {
    return { reason: NotParseableReason.UnsupportedSyntax, detail: `group ${text}` };
  }
  if (values.length !== chunks.length) {
    return { reason: NotParseableReason.ValueCountMismatch, detail: `${String(values.length)} values for ${String(chunks.length)} salts` };
  }
  return { phrases: values.map((v) => [v]), group: text.includes("+") ? "plus" : "slash" };
}

/** Collect each chunk's own inline and parenthesised strengths. */
function assignSingles(chunks: readonly ChunkParse[]): Assigned | ParseIssue {
  const phrases: StrengthPhrase[][] = [];
  for (const chunk of chunks) {
    const own: StrengthPhrase[] = [...chunk.inline];
    for (const text of chunk.parenStrengths) {
      const parsed = parseSingleStrength(text);
      if (parsed === null) {
        return { reason: NotParseableReason.UnknownParen, detail: `(${text})` };
      }
      if (typeof parsed === "string") {
        return strengthIssue(parsed, text);
      }
      own.push(parsed);
    }
    phrases.push(own);
  }
  return { phrases: applyTrailingVolume(phrases), group: null };
}

/** F5: "A 200mg and B 40mg per 5ml" - a volume only on the last component applies to all. */
export function applyTrailingVolume(phrases: readonly (readonly StrengthPhrase[])[]): StrengthPhrase[][] {
  const last = phrases[phrases.length - 1];
  const volume = last?.length === 1 ? last[0]?.volumeMl ?? null : null;
  const othersPlain = phrases.slice(0, -1).every((p) => p.length === 1 && p[0]?.volumeMl === null);
  if (volume === null || phrases.length < MIN_COMPONENTS_FOR_TRAILING_VOLUME || !othersPlain) {
    return phrases.map((p) => [...p]);
  }
  return phrases.map((p) => p.map((phrase) => ({ ...phrase, volumeMl: phrase.volumeMl ?? volume })));
}

/** Collapse a chunk's phrases into at most one total and one per-ml strength. */
export function toStrengthSet(phrases: readonly StrengthPhrase[]): StrengthSet | ParseIssue {
  let total: StrengthSet["total"] = null;
  let perMl: StrengthSet["perMl"] = null;
  for (const phrase of phrases) {
    const set = phraseToSet(phrase);
    if ((set.total !== null && total !== null) || (set.perMl !== null && perMl !== null)) {
      return { reason: NotParseableReason.UnsupportedSyntax, detail: "more than one strength per slot" };
    }
    total = set.total ?? total;
    perMl = set.perMl ?? perMl;
  }
  if (total === null && perMl === null) {
    return { reason: NotParseableReason.ComponentWithoutStrength, detail: "no strength" };
  }
  return { total, perMl };
}

interface NameParts {
  readonly molecule: string;
  readonly saltForm: string | null;
}

/** Accept parenthesised restatements only when they name the same molecule and release. */
function resolveClarifiers(chunk: ChunkParse, base: NameParts, release: ReleaseType, vocab: Vocabulary): NameParts | ParseIssue {
  let saltForm = base.saltForm;
  for (const text of chunk.clarifiers) {
    const releases = findReleases(text, vocab);
    const cleaned = removeSpans(text, [...findDosageForms(text, vocab), ...releases]);
    const clarified = decomposeName(cleaned, vocab);
    const releaseOk = releases.every((r) => r.value === release);
    const saltOk = clarified.saltForm === null || saltForm === null || clarified.saltForm === saltForm;
    if (clarified.molecule !== base.molecule || !releaseOk || !saltOk) {
      return { reason: NotParseableReason.UnknownParen, detail: `(${text})` };
    }
    saltForm = saltForm ?? clarified.saltForm;
  }
  return { molecule: base.molecule, saltForm };
}

/** Build one Component from a parsed chunk, guarding the name. */
function buildComponent(chunk: ChunkParse, strength: StrengthSet, productRelease: ReleaseType | null, vocab: Vocabulary): Component | ParseIssue {
  if (chunk.release !== null && productRelease !== null && chunk.release !== productRelease) {
    return { reason: NotParseableReason.ConflictingRelease, detail: chunk.name };
  }
  const release = chunk.release ?? productRelease ?? ReleaseType.IR;
  const guard = nameProblem(chunk.name, vocab);
  if (guard !== null) {
    return { reason: NotParseableReason.NonMoleculeWord, detail: `${guard.kind}: ${guard.token}` };
  }
  const base = decomposeName(chunk.name, vocab);
  if (base.molecule === "") {
    return { reason: NotParseableReason.ComponentWithoutName, detail: chunk.name };
  }
  if (!NAME_CHARS.test(chunk.name)) {
    return { reason: NotParseableReason.UnsupportedSyntax, detail: `name characters: ${chunk.name}` };
  }
  if (chunk.elemental !== null && chunk.elemental !== base.molecule) {
    return { reason: NotParseableReason.UnknownParen, detail: `(as elemental ${chunk.elemental})` };
  }
  const named = resolveClarifiers(chunk, base, release, vocab);
  if (isIssue(named)) {
    return named;
  }
  return { ...named, strength, release, basis: chunk.elemental === null ? "as_labelled" : "elemental" };
}

/** Parse every chunk, dropping excipient chunks. */
function parseChunks(parts: readonly string[], annotations: readonly Annotation[], vocab: Vocabulary): ChunkParse[] | ParseIssue {
  const chunks: ChunkParse[] = [];
  for (const part of parts) {
    const parsed = parseChunk(part, annotations, vocab);
    if (isIssue(parsed)) {
      return parsed;
    }
    if (!parsed.excipient) {
      chunks.push(parsed);
    }
  }
  return chunks;
}

/** Parse the component section of a name (dosage form and product release removed). */
export function parseComponents(
  text: string,
  baseAnnotations: readonly Annotation[],
  productRelease: ReleaseType | null,
  vocab: Vocabulary,
): ComponentsShape | ParseIssue {
  const annotations = [...baseAnnotations];
  const prepared = extractInlineGroups(text, annotations);
  const parts = prepared.split(SEPARATOR);
  const chunks = parseChunks(parts, annotations, vocab);
  if (isIssue(chunks)) {
    return chunks;
  }
  const assigned = assignGroup(chunks) ?? assignSingles(chunks);
  if (isIssue(assigned)) {
    return assigned;
  }
  const components: Component[] = [];
  for (const [index, chunk] of chunks.entries()) {
    const set = toStrengthSet(assigned.phrases[index] ?? []);
    const component = isIssue(set) ? set : buildComponent(chunk, set, productRelease, vocab);
    if (isIssue(component)) {
      return component;
    }
    components.push(component);
  }
  return {
    components,
    chunkCount: parts.length,
    usedPlus: /\s*\+\s*/u.test(prepared),
    group: assigned.group,
    perChunkParen: chunks.length > 1 && chunks.every((c) => c.parenStrengths.length > 0 && c.inline.length === 0),
  };
}
