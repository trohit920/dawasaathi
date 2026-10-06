/**
 * @file Salt names the user typed and kept although no suggestion matched ("my medicine is
 * not in this list"), so the result can say "We could not recognise ..." instead of
 * "Not in the Jan Aushadhi list". sessionStorage only; every access is wrapped. Display
 * only: the matcher is unchanged.
 */

const KEY = "dawasaathi.typed-unrecognised.v1";

/** Remember the names kept without a suggestion (replaces any earlier list). */
export function rememberUnrecognised(names: readonly string[]): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(names.map((n) => n.trim()).filter((n) => n !== "")));
  } catch {
    // Storage blocked: the result falls back to the standard wording.
  }
}

/** The remembered names that are still in this reading (case-insensitive). */
export function unrecognisedIn(molecules: readonly string[]): string[] {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    const names = raw === null ? [] : (JSON.parse(raw) as unknown);
    if (!Array.isArray(names)) return [];
    const present = new Set(molecules.map((m) => m.trim().toLowerCase()));
    return names.filter((n): n is string => typeof n === "string" && present.has(n.toLowerCase()));
  } catch {
    return [];
  }
}
