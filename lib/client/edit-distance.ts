/**
 * @file "Did you mean" for typed salt names (pure): restricted Damerau-Levenshtein
 * distance (optimal string alignment: insert, delete, substitute, swap two neighbours)
 * and the closest catalogue names. Suggestions only; nothing is ever applied for the user
 * and matching stays exact.
 */

/** Largest edit distance offered as a suggestion. */
export const MAX_SUGGEST_DISTANCE = 2;
/** Shortest typed name that gets spelling suggestions (shorter names give noise). */
export const MIN_SUGGEST_LENGTH = 5;
/** Most suggestions shown. */
export const MAX_SPELLING_SUGGESTIONS = 3;
/** A swap of neighbours looks two characters back. */
const SWAP = 2;

/** Optimal-string-alignment distance between two strings (case as given). */
export function editDistance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const row = d[i] ?? [];
      const up = d[i - 1] ?? [];
      let best = Math.min((up[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, (up[j - 1] ?? 0) + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - SWAP] && a[i - SWAP] === b[j - 1]) best = Math.min(best, (d[i - SWAP]?.[j - SWAP] ?? 0) + 1);
      row[j] = best;
    }
  }
  return d[a.length]?.[b.length] ?? 0;
}

/** Closest names within MAX_SUGGEST_DISTANCE, nearest first then alphabetical; none for short queries. */
export function closeSpellings(query: string, names: readonly string[], limit: number = MAX_SPELLING_SUGGESTIONS): string[] {
  const q = query.trim().toLowerCase();
  if (q.length < MIN_SUGGEST_LENGTH) return [];
  return names
    .map((name) => ({ name, d: Math.abs(name.length - q.length) > MAX_SUGGEST_DISTANCE ? Infinity : editDistance(q, name.toLowerCase()) }))
    .filter((x) => x.d > 0 && x.d <= MAX_SUGGEST_DISTANCE)
    .sort((x, y) => x.d - y.d || x.name.localeCompare(y.name))
    .slice(0, limit)
    .map((x) => x.name);
}
