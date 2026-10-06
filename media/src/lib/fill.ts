/**
 * @file Template filling (pure): replaces every fact placeholder (double braces around
 * "fact:" and a key) with the fact's display
 * text and fails on any key that is not in the table, so no number reaches media text
 * without a source.
 */
import type { Fact } from "./fact-build";

/** Raised when a template names an unknown fact. */
export class UnresolvedFactError extends Error {
  override readonly name = "UnresolvedFactError";
}

const FACT_RE = /\{\{fact:([a-z0-9_]+)\}\}/gu;
const ANY_PLACEHOLDER = /\{\{[^}]*\}\}/u;

/** Keys a template uses, in order of first use. */
export function factKeys(template: string): string[] {
  return [...new Set([...template.matchAll(FACT_RE)].map((m) => m[1] ?? ""))];
}

/** Fill a template; throws listing every unresolved key or malformed placeholder. */
export function fillTemplate(template: string, facts: Readonly<Record<string, Fact>>, where: string): string {
  const missing = factKeys(template).filter((k) => facts[k] === undefined);
  if (missing.length > 0) throw new UnresolvedFactError(`${where}: unresolved facts ${missing.join(", ")}`);
  const out = template.replace(FACT_RE, (_m, key: string) => facts[key]?.display ?? "");
  if (ANY_PLACEHOLDER.test(out)) throw new UnresolvedFactError(`${where}: malformed placeholder ${ANY_PLACEHOLDER.exec(out)?.[0] ?? ""}`);
  return out;
}

/** Keys used by a template whose facts are pending. */
export function pendingKeys(template: string, facts: Readonly<Record<string, Fact>>): string[] {
  return factKeys(template).filter((k) => facts[k]?.status === "pending");
}
