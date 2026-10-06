/**
 * @file The matcher: returns every catalogue product whose composition is identical to
 * the confirmed query, or a reason why there is no safe match. It never returns a
 * near or closest product, and a NO_SAFE_MATCH result carries reasons only. Whenever
 * there is no exact match and an unparsed row names every molecule, the result is
 * CANNOT_VERIFY (no product), even if parsed rows with another form or strength exist;
 * NOT_IN_CATALOGUE only when no row, parsed or unparsed, names any strip molecule.
 */
import type { CatalogueIndex } from "./catalogue-index";
import { compareComposition, moleculeKey } from "./compare";
import { normaliseExtraction, isInvalidInput } from "./normalise-extraction";
import type { StripExtraction } from "./extraction-types";
import { genericPerUnitSortKey } from "./pricing";
import { unparsedMentionsAll, unparsedMentionsAny } from "./unverifiable";
import { type Composition, type MatchResult, NoMatchReason, type ParsedProduct } from "./types";
import { VOCAB, type Vocabulary } from "./vocab";

/** True when any catalogue molecule set shares a molecule with the query. */
function overlapsAnySet(query: readonly string[], index: CatalogueIndex): boolean {
  const wanted = new Set(query);
  return index.moleculeSets.some((set) => set.some((molecule) => wanted.has(molecule)));
}

/** Order products by per-unit generic price, then drug code. */
function byPerUnitPrice(a: ParsedProduct, b: ParsedProduct): number {
  const keyA = genericPerUnitSortKey(a.row);
  const keyB = genericPerUnitSortKey(b.row);
  return keyA - keyB || a.row.drugCode - b.row.drugCode;
}

/** Match a confirmed composition against the catalogue index. */
export function matchComposition(query: Composition, index: CatalogueIndex, vocab: Vocabulary = VOCAB): MatchResult {
  const molecules = query.components.map((c) => c.molecule);
  const candidates = index.byKey.get(moleculeKey(query.components)) ?? [];
  const couldBeUnread = unparsedMentionsAll(molecules, index.unparsedMentions, query.dosageForm);
  if (candidates.length === 0) {
    if (couldBeUnread) {
      return { status: "CANNOT_VERIFY" };
    }
    if (overlapsAnySet(molecules, index)) {
      const reason = NoMatchReason.ComponentSetDiffers;
      return { status: "NO_SAFE_MATCH", reason, reasons: [reason] };
    }
    // "Not in the list" is a strong negative claim: only when no row, read or unread, names any strip molecule.
    return unparsedMentionsAny(molecules, index.unparsedMentions) ? { status: "CANNOT_VERIFY" } : { status: "NOT_IN_CATALOGUE" };
  }
  const matches: ParsedProduct[] = [];
  let best: { reason: NoMatchReason; depth: number } | null = null;
  const reasons = new Set<NoMatchReason>();
  for (const candidate of candidates) {
    const comparison = compareComposition(query, candidate.composition, vocab);
    if (comparison.equal) {
      matches.push(candidate);
      continue;
    }
    reasons.add(comparison.reason);
    if (best === null || comparison.depth > best.depth) {
      best = comparison;
    }
  }
  if (matches.length > 0) {
    return { status: "MATCH", products: matches.sort(byPerUnitPrice) };
  }
  if (couldBeUnread) {
    // A NO_SAFE_MATCH reason may only describe rows we could read. An unread row naming
    // every molecule might hold this exact form and strength, so the honest answer is
    // "cannot verify", never "the list has it, but not with this strength".
    return { status: "CANNOT_VERIFY" };
  }
  const reason = best?.reason ?? NoMatchReason.ComponentSetDiffers;
  return { status: "NO_SAFE_MATCH", reason, reasons: [...reasons].sort() };
}

/** Normalise a strip extraction and match it; invalid input is returned as INVALID_INPUT. */
export function matchExtraction(extraction: StripExtraction, index: CatalogueIndex, vocab: Vocabulary = VOCAB): MatchResult {
  const composition = normaliseExtraction(extraction, vocab);
  if (isInvalidInput(composition)) {
    return composition;
  }
  return matchComposition(composition, index, vocab);
}
