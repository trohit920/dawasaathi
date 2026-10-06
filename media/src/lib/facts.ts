/**
 * @file The only way a number reaches a video frame. Reads src/generated/facts.json
 * (written by scripts/collect-facts.ts from the allowed sources); `fact()` accepts only
 * keys present in that file, so an unknown key is a compile error.
 */
import table from "../generated/facts.json";
import type { Fact } from "./fact-build";

/** Every known fact key. */
export type FactKey = keyof typeof table;

const FACTS: Readonly<Record<FactKey, Fact>> = table as Readonly<Record<FactKey, Fact>>;

/** Display text of a fact ("pending" for pending metrics). */
export function fact(key: FactKey): string {
  return FACTS[key].display;
}

/** The full fact record (for source lines). */
export function factRecord(key: FactKey): Fact {
  return FACTS[key];
}

/** Fact display in a language: the Hindi variant (key + "_hi") when one exists. */
export function factIn(key: FactKey, language: string): string {
  const hi = `${key}_hi`;
  return language === "hi" && hi in FACTS ? FACTS[hi as FactKey].display : FACTS[key].display;
}

/** Source line in a language (Hindi sources and dates where the cited table has them). */
export function sourceLineIn(key: FactKey, language: string): string {
  const f = FACTS[key];
  if (language !== "hi" || f.sourceHi === undefined) return sourceLine(key);
  return f.asOfHi === undefined || f.sourceHi.includes(f.asOfHi) ? `स्रोत: ${f.sourceHi}` : `स्रोत: ${f.sourceHi}; आँकड़ा ${f.asOfHi} का`;
}

/** Source line for a cited or measured fact, shown on screen next to the number. */
export function sourceLine(key: FactKey): string {
  const f = FACTS[key];
  return f.asOf === undefined || f.source.includes(f.asOf) ? `Source: ${f.source}` : `Source: ${f.source}; figure for ${f.asOf}`;
}
