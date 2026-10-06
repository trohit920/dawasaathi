/**
 * @file Closed-world guard for ingredient names (catalogue and strip side alike).
 * A name may contain only letter/digit tokens (internal hyphens and apostrophes
 * allowed) and none of the reviewed non-molecule words (routes, forms, release words,
 * prepositions, conjunctions, descriptors). Anything else makes the input abstain.
 */
import { VOCAB, type Vocabulary } from "./vocab";

const TOKEN = /^[\p{L}\p{N}](?:[\p{L}\p{N}'-]*[\p{L}\p{N}])?$/u;

/** Why a name was rejected, or null when it is acceptable. */
export type NameProblem = { readonly kind: "bad_token" | "non_molecule_word"; readonly token: string } | null;

/** Check a lower-case canonical ingredient name. */
export function nameProblem(name: string, vocab: Vocabulary = VOCAB): NameProblem {
  for (const token of name.split(/\s+/u).filter((t) => t !== "")) {
    if (!TOKEN.test(token)) {
      return { kind: "bad_token", token };
    }
    const parts = [token, ...token.split("-")];
    const denied = parts.find((part) => vocab.nonMoleculeWords.has(part));
    if (denied !== undefined) {
      return { kind: "non_molecule_word", token: denied };
    }
  }
  return null;
}
