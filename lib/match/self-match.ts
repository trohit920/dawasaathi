/**
 * @file Catalogue self-consistency check (pure): every parsed product queried with its
 * own composition must match itself, and every returned product must be identical by
 * an independent canonical comparison (not the matcher's own compareComposition).
 * Feeds the matcher-level numbers in evals/results.json (structured inputs, not photos).
 */
import type { CatalogueIndex } from "./catalogue-index";
import { canonicalComposition } from "./eval-mutations";
import { matchComposition } from "./match";

/** Self-match statistics over a catalogue index. */
export interface SelfMatchStats {
  readonly products: number;
  readonly selfMatched: number;
  readonly crossFalseMatches: number;
  readonly failures: readonly number[];
}

/** Query every parsed product with its own composition and count failures. */
export function selfMatch(index: CatalogueIndex): SelfMatchStats {
  let products = 0;
  let selfMatched = 0;
  let crossFalseMatches = 0;
  const failures: number[] = [];
  for (const group of index.byKey.values()) {
    for (const product of group) {
      products += 1;
      const result = matchComposition(product.composition, index);
      const returned = result.status === "MATCH" ? result.products : [];
      if (returned.some((p) => p.row.drugCode === product.row.drugCode)) {
        selfMatched += 1;
      } else {
        failures.push(product.row.drugCode);
      }
      const want = canonicalComposition(product.composition);
      crossFalseMatches += returned.filter((p) => canonicalComposition(p.composition) !== want).length;
    }
  }
  return { products, selfMatched, crossFalseMatches, failures };
}
