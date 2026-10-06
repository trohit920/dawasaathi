/**
 * @file Vocabulary lookups for release terms and dosage forms in lower-case text.
 * Matching is whole-word and longest-phrase-first; there is no fuzzy matching.
 */
import { VOCAB, type DosagePhrase, type Vocabulary } from "./vocab";
import type { ReleaseType } from "./types";

/** A vocabulary phrase found in a text, with its span. */
export interface Found<T> {
  readonly value: T;
  readonly start: number;
  readonly end: number;
}

/** Escape a literal for use inside a RegExp. */
function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

/** Whole-word, global pattern for a vocabulary phrase. */
function wordPattern(phrase: string): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(phrase)}(?![\\p{L}\\p{N}])`, "gu");
}

/** Return the release class when the whole text is exactly one release phrase. */
export function exactRelease(text: string, vocab: Vocabulary = VOCAB): ReleaseType | null {
  const key = text.trim().toLowerCase();
  return vocab.releasePhrases.find((entry) => entry.phrase === key)?.release ?? null;
}

/** Find all non-overlapping release phrases (longest first) in lower-case text. */
export function findReleases(text: string, vocab: Vocabulary = VOCAB): Found<ReleaseType>[] {
  return findAll(text, vocab.releasePhrases.map((e) => ({ phrase: e.phrase, value: e.release })));
}

/** Find all non-overlapping dosage-form phrases (longest first) in lower-case text. */
export function findDosageForms(text: string, vocab: Vocabulary = VOCAB): Found<DosagePhrase>[] {
  return findAll(text, vocab.dosagePhrases.map((e) => ({ phrase: e.phrase, value: e })));
}

/** Find non-overlapping phrase occurrences, longest phrases claiming text first. */
function findAll<T>(text: string, entries: readonly { phrase: string; value: T }[]): Found<T>[] {
  const taken: boolean[] = new Array<boolean>(text.length).fill(false);
  const found: Found<T>[] = [];
  for (const entry of entries) {
    for (const match of text.matchAll(wordPattern(entry.phrase))) {
      const start = match.index;
      const end = start + match[0].length;
      if (taken.slice(start, end).some(Boolean)) {
        continue;
      }
      taken.fill(true, start, end);
      found.push({ value: entry.value, start, end });
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

/** Remove the given spans from text and collapse whitespace. */
export function removeSpans(text: string, spans: readonly { start: number; end: number }[]): string {
  let result = text;
  for (const span of [...spans].sort((a, b) => b.start - a.start)) {
    result = `${result.slice(0, span.start)} ${result.slice(span.end)}`;
  }
  return result.replace(/\s+/gu, " ").trim();
}
