/**
 * @file Splits a canonical ingredient name into molecule and salt form.
 * Trailing salt, ester and hydrate words become the salt form; if none trail, a
 * leading cation ("sodium valproate") is always moved into the salt form too (so
 * "calcium dobesilate" and "calcium dobesilate monohydrate" share one molecule). The same rule runs on catalogue names
 * and on strip text, so both sides decompose identically.
 */
import { VOCAB, type Vocabulary } from "./vocab";

/** Cations that may precede the molecule name ("potassium clavulanate"). */
export const LEADING_CATIONS: ReadonlySet<string> = new Set(["sodium", "disodium", "potassium", "dipotassium", "calcium", "magnesium"]);
const MAX_SALT_WORDS = 2;

/** A decomposed ingredient name. */
export interface MoleculeName {
  readonly molecule: string;
  readonly saltForm: string | null;
}

/** Length (in words) of the salt-form phrase at the end of the tokens, or 0. */
function trailingSalt(tokens: readonly string[], vocab: Vocabulary): number {
  for (let size = MAX_SALT_WORDS; size >= 1; size -= 1) {
    if (tokens.length > size && vocab.saltForms.has(tokens.slice(-size).join(" "))) {
      return size;
    }
  }
  return 0;
}

/** Decompose a lower-case canonical name; empty input gives an empty molecule. */
export function decomposeName(name: string, vocab: Vocabulary = VOCAB): MoleculeName {
  let tokens = name.trim().split(/\s+/u).filter((token) => token.length > 0);
  const salts: string[] = [];
  for (let size = trailingSalt(tokens, vocab); size > 0; size = trailingSalt(tokens, vocab)) {
    salts.unshift(tokens.slice(-size).join(" "));
    tokens = tokens.slice(0, -size);
  }
  const first = tokens[0];
  if (tokens.length > 1 && first !== undefined && LEADING_CATIONS.has(first)) {
    salts.unshift(first);
    tokens = tokens.slice(1);
  }
  return { molecule: tokens.join(" "), saltForm: salts.length > 0 ? salts.join(" ") : null };
}
