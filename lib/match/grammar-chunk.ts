/**
 * @file Parses one component chunk of a catalogue name ("metoprolol succinate 25mg
 * (extended release)") into its name, inline strengths, release and annotations.
 * Pure; problems are returned as ParseIssue values, never thrown.
 */
import { type Annotation, isIssue, type ParseIssue, PLACEHOLDER } from "./grammar-annotations";
import { findReleases, removeSpans } from "./lexicon";
import { BARE_NUMBER, findStrengths, type StrengthPhrase, type StrengthProblem } from "./strength";
import { NotParseableReason, type ReleaseType } from "./types";
import type { Vocabulary } from "./vocab";

/** Phrases that carry no composition information inside a chunk. */
const FILLER = /(?<![\p{L}])(?:per vial|per tablet|per capsule|per sachet|each)(?![\p{L}])/gu;

/** A chunk after inline parsing, before strength assignment. */
export interface ChunkParse {
  readonly name: string;
  readonly inline: readonly StrengthPhrase[];
  readonly parenStrengths: readonly string[];
  readonly release: ReleaseType | null;
  readonly excipient: boolean;
  readonly elemental: string | null;
  readonly clarifiers: readonly string[];
}

/** Map a strength problem to a NotParseable reason. */
export function strengthIssue(problem: StrengthProblem, context: string): ParseIssue {
  const reasons: Record<StrengthProblem, NotParseableReason> = {
    PERCENT_BASIS_MISSING: NotParseableReason.PercentBasisMissing,
    UNKNOWN_UNIT: NotParseableReason.UnknownUnit,
    ZERO_VALUE: NotParseableReason.NoStrength,
  };
  return { reason: reasons[problem], detail: context };
}

interface PlaceholderInfo {
  readonly text: string;
  readonly found: readonly Annotation[];
}

/** Replace placeholder tokens by spaces and return the annotations they referenced. */
function takePlaceholders(chunk: string, annotations: readonly Annotation[]): PlaceholderInfo {
  const found = [...chunk.matchAll(PLACEHOLDER)].flatMap((m) => {
    const annotation = annotations[Number(m[1])];
    return annotation === undefined ? [] : [annotation];
  });
  return { text: chunk.replace(PLACEHOLDER, " ").replace(/\s+/gu, " ").trim(), found };
}

/** The single release class stated in a chunk (inline or parenthesised), or a conflict issue. */
function chunkRelease(placeholders: readonly Annotation[], inline: readonly ReleaseType[]): ReleaseType | null | ParseIssue {
  const releases = new Set<ReleaseType>(inline);
  for (const annotation of placeholders) {
    if (annotation.kind === "release") {
      releases.add(annotation.release);
    }
  }
  if (releases.size > 1) {
    return { reason: NotParseableReason.ConflictingRelease, detail: [...releases].join(",") };
  }
  return [...releases][0] ?? null;
}

/** True when words other than strengths, release terms and filler follow the first strength. */
function hasTrailingWords(tail: string, vocab: Vocabulary): boolean {
  const strengths = findStrengths(tail).filter((p): p is StrengthPhrase => typeof p !== "string");
  const withoutStrengths = removeSpans(tail, strengths);
  const rest = removeSpans(withoutStrengths, findReleases(withoutStrengths, vocab)).replace(FILLER, " ");
  return /\p{L}/u.test(rest);
}

/** Parse one chunk; returns the parsed parts or the first problem found. */
export function parseChunk(chunk: string, annotations: readonly Annotation[], vocab: Vocabulary): ChunkParse | ParseIssue {
  const { text, found } = takePlaceholders(chunk, annotations);
  const inline: StrengthPhrase[] = [];
  for (const phrase of findStrengths(text)) {
    if (typeof phrase === "string") {
      return strengthIssue(phrase, chunk);
    }
    inline.push(phrase);
  }
  const first = inline[0];
  if (first !== undefined && hasTrailingWords(text.slice(first.end), vocab)) {
    return { reason: NotParseableReason.TrailingText, detail: chunk };
  }
  const withoutStrengths = removeSpans(text, inline);
  const releases = findReleases(withoutStrengths, vocab);
  const name = removeSpans(withoutStrengths, releases).replace(FILLER, " ").replace(/\s+/gu, " ").trim();
  if (BARE_NUMBER.test(name)) {
    return { reason: NotParseableReason.UnitMissing, detail: chunk };
  }
  const release = chunkRelease(found, releases.map((r) => r.value));
  if (isIssue(release)) {
    return release;
  }
  const elemental = found.find((a) => a.kind === "elemental");
  return {
    name,
    inline,
    parenStrengths: found.flatMap((a) => (a.kind === "strengths" ? [a.text] : [])),
    release,
    excipient: found.some((a) => a.kind === "excipient"),
    elemental: elemental?.kind === "elemental" ? elemental.molecule : null,
    clarifiers: found.flatMap((a) => (a.kind === "clarifier" ? [a.text] : [])),
  };
}
