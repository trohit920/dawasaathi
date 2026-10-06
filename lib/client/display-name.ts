/**
 * @file Indian display names for molecules (pure). The matcher keeps canonical INN names
 * (for example "acetaminophen"); patients and chemists in India read the IP name on the
 * strip ("paracetamol"). This map is built from the reviewed synonym vocabulary, using
 * only the entries whose source name is the Indian Pharmacopoeia / common Indian name.
 * Display only: matching keys never change.
 */
import { VOCAB } from "../match/vocab";

/** Synonym source names that are the Indian label names (lower case). */
export const INDIAN_NAMES: ReadonlySet<string> = new Set([
  "paracetamol", "amoxycillin", "frusemide", "lignocaine", "sulphamethoxazole", "torsemide",
  "glyceryl trinitrate", "cholecalciferol", "thyroxine sodium", "aspirin",
]);

/** Canonical (lower case) to Indian name (lower case), from the vocabulary. */
export const DISPLAY_NAMES: ReadonlyMap<string, string> = new Map(
  VOCAB.synonyms.filter((s) => INDIAN_NAMES.has(s.from.toLowerCase())).map((s) => [s.to.toLowerCase(), s.from.toLowerCase()]),
);

/** Replace a canonical name inside a molecule string with its Indian name, keeping the first letter's case. */
export function displayMolecule(name: string): string {
  const lower = name.toLowerCase();
  for (const [canonical, indian] of DISPLAY_NAMES) {
    const at = lower.indexOf(canonical);
    if (at === -1) continue;
    const before = lower.slice(0, at);
    const after = lower.slice(at + canonical.length);
    if ((before !== "" && !before.endsWith(" ")) || (after !== "" && !after.startsWith(" "))) continue;
    const out = `${name.slice(0, at)}${indian}${name.slice(at + canonical.length)}`;
    const first = name.charAt(0);
    return first !== "" && first === first.toUpperCase() ? `${out.charAt(0).toUpperCase()}${out.slice(1)}` : out;
  }
  return name;
}
