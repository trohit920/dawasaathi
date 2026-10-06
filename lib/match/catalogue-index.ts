/**
 * @file Catalogue index: parsed products keyed by their sorted molecule set.
 * Unparseable rows are kept aside with their reasons and are never candidates; the
 * canonical tokens of unparsed medicine names are kept for CANNOT_VERIFY only.
 */
import { moleculeKey } from "./compare";
import { NotParseableReason, type NotParseable, type ParsedProduct } from "./types";
import { type UnparsedMention, unparsedMention } from "./unverifiable";
import { VOCAB, type Vocabulary } from "./vocab";

/** Lookup structure used by matchComposition. */
export interface CatalogueIndex {
  readonly byKey: ReadonlyMap<string, readonly ParsedProduct[]>;
  readonly moleculeSets: readonly (readonly string[])[];
  readonly notParseable: readonly NotParseable[];
  readonly parsedCount: number;
  /** Unparsed medicine names (surgical rows excluded): canonical tokens and the known molecules they name. */
  readonly unparsedMentions: readonly UnparsedMention[];
}

/** Build the index from parser output; `unparsedNames` adds names of rows parsed elsewhere. */
export function buildIndex(rows: readonly (ParsedProduct | NotParseable)[], unparsedNames: readonly string[] = [], vocab: Vocabulary = VOCAB): CatalogueIndex {
  const byKey = new Map<string, ParsedProduct[]>();
  const notParseable: NotParseable[] = [];
  let parsedCount = 0;
  for (const row of rows) {
    if (row.kind === "not_parseable") {
      notParseable.push(row);
      continue;
    }
    parsedCount += 1;
    const key = moleculeKey(row.composition.components);
    byKey.set(key, [...(byKey.get(key) ?? []), row]);
  }
  const moleculeSets = [...byKey.values()].map((group) => (group[0]?.composition.components ?? []).map((c) => c.molecule));
  const names = [...notParseable.filter((r) => r.reason !== NotParseableReason.SurgicalGroup).map((r) => r.row.genericName), ...unparsedNames];
  const known = [...new Set(moleculeSets.flat())];
  return { byKey, moleculeSets, notParseable, parsedCount, unparsedMentions: names.map((n) => unparsedMention(n, known, vocab)) };
}
