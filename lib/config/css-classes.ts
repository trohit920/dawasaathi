/**
 * @file Build-output check helpers (pure): find arbitrary-value Tailwind utilities used in
 * TSX class strings (for example `grid-cols-[2rem_6.5rem_1fr]`) and test whether built CSS
 * defines them. A stale build cache drops new utilities while the build still succeeds;
 * these classes appear only in TSX, so their absence from the CSS proves the problem.
 */

const CLASS_ATTR = /className=(?:"([^"]*)"|\{`([^`]*)`\})/gu;
const ARBITRARY = /^[a-z][a-z0-9-]*-\[[^\]\s]+\]$/u;
const VARIANT = /^(?:[a-z0-9-]+:)+/u;
/** How a variant separator is escaped in a selector (`md\:`). */
const VARIANT_ESCAPE = "\\:";

/** Arbitrary-value utilities (variants removed) in the static class strings of a TSX source. */
export function arbitraryUtilities(source: string): string[] {
  const out = new Set<string>();
  for (const match of source.matchAll(CLASS_ATTR)) {
    const [, quoted, template] = match;
    const text = (quoted ?? template ?? "").replace(/\$\{[^}]*\}/gu, " ");
    for (const token of text.split(/\s+/u)) {
      const bare = token.replace(VARIANT, "");
      if (ARBITRARY.test(bare)) out.add(bare);
    }
  }
  return [...out].sort();
}

/** The class as it appears in a CSS selector (Tailwind escapes brackets, dots, slashes and the like). */
export function cssSelectorFor(utility: string): string {
  return `.${utility.replace(/[^A-Za-z0-9_-]/gu, (ch) => `\\${ch}`)}`;
}

/** True when the CSS has a selector for the utility, bare (`.x`) or behind a variant (`.md\:x`). */
function defines(css: string, utility: string): boolean {
  const body = cssSelectorFor(utility).slice(1);
  let at = css.indexOf(body);
  while (at !== -1) {
    const before = css.slice(Math.max(0, at - VARIANT_ESCAPE.length), at);
    if (css[at - 1] === "." || before === VARIANT_ESCAPE) return true;
    at = css.indexOf(body, at + 1);
  }
  return false;
}

/** Utilities from the list that the CSS text does not define. */
export function missingUtilities(utilities: readonly string[], css: string): string[] {
  return utilities.filter((u) => !defines(css, u));
}
