/**
 * @file Molecule autocomplete for typed entry (pure). The index is built from the
 * catalogue's own molecule names plus the vocabulary's synonyms and typo fixes that
 * resolve to a catalogue molecule (so "amoxycillin" suggests "amoxicillin"). It only
 * suggests; the matcher stays closed-world and decides on exact equality.
 */
import { VOCAB, type Vocabulary } from "./vocab";

/** One suggestion; `via` is the alias the user typed when it is not the molecule itself. */
export interface MoleculeSuggestion {
  readonly molecule: string;
  readonly via: string | null;
}

/** A searchable alias of a molecule. */
interface Alias {
  readonly key: string;
  readonly molecule: string;
  readonly words: readonly string[];
  readonly isName: boolean;
}

/** Prepared index (build once per catalogue). */
export interface MoleculeIndex {
  readonly aliases: readonly Alias[];
}

/** Default number of suggestions. */
export const SUGGESTION_LIMIT = 8;
/** Below this many characters only prefix matches are offered (substring noise otherwise). */
export const MIN_SUBSTRING_QUERY = 3;
const RANK_EXACT = 0;
const RANK_PREFIX = 1;
const RANK_WORD_PREFIX = 2;
const RANK_SUBSTRING = 3;
const ALIAS_PENALTY = 0.5;

/** Lower-case, collapse spaces. */
function normal(text: string): string {
  return text.toLowerCase().replace(/\s+/gu, " ").trim();
}

/** Build the index from catalogue molecule names (any case; the first spelling of a duplicate is kept). */
export function buildMoleculeIndex(molecules: readonly string[], vocab: Vocabulary = VOCAB): MoleculeIndex {
  const names = new Map<string, string>();
  for (const m of molecules) if (!names.has(normal(m))) names.set(normal(m), m);
  const alias = (key: string, molecule: string, isName: boolean): Alias => ({ key, molecule, words: key.split(/[\s,()+-]+/u).filter((w) => w !== ""), isName });
  const aliases: Alias[] = [...names].map(([key, molecule]) => alias(key, molecule, true));
  const extra = [...vocab.synonyms.map((s) => [s.from, s.to] as const), ...[...vocab.typos].map(([from, to]) => [from, to] as const)];
  for (const [from, to] of extra) {
    const target = names.get(normal(to));
    if (target !== undefined && !names.has(normal(from))) aliases.push(alias(normal(from), target, false));
  }
  return { aliases };
}

/** Rank of an alias for a query, or null when it does not match. */
function rankOf(a: Alias, q: string): number | null {
  if (a.key === q) return RANK_EXACT;
  if (a.key.startsWith(q)) return RANK_PREFIX;
  if (a.words.some((w) => w.startsWith(q))) return RANK_WORD_PREFIX;
  return q.length >= MIN_SUBSTRING_QUERY && a.key.includes(q) ? RANK_SUBSTRING : null;
}

/** Suggestions for what the user has typed: exact, then prefix, word prefix, substring; real names before aliases. */
export function suggestMolecules(index: MoleculeIndex, query: string, limit: number = SUGGESTION_LIMIT): readonly MoleculeSuggestion[] {
  const q = normal(query);
  if (q === "") return [];
  const best = new Map<string, { score: number; via: string | null }>();
  for (const a of index.aliases) {
    const rank = rankOf(a, q);
    if (rank === null) continue;
    const score = rank + (a.isName ? 0 : ALIAS_PENALTY);
    const current = best.get(a.molecule);
    if (current === undefined || score < current.score) best.set(a.molecule, { score, via: a.isName ? null : a.key });
  }
  return [...best]
    .sort(([ma, a], [mb, b]) => a.score - b.score || ma.length - mb.length || (ma < mb ? -1 : 1))
    .slice(0, Math.max(0, limit))
    .map(([molecule, { via }]) => ({ molecule, via }));
}
