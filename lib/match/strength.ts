/**
 * @file Strength phrase parsing for catalogue names.
 * Recognises "500mg", "1.5 g", "60000 IU", "2% w/w", "0.5%w/v", "4 mg per ml",
 * "80 mg per 2ml", "100mg/5ml", "(15Mg/5Ml)" and slash or plus value groups. Values
 * stay exact rationals; concentrations are normalised to amount per 1 ml.
 */
import { div, isPositive, parseDecimal, rational } from "./rational";
import type { Rational, Strength, StrengthSet } from "./types";
import { canonicalUnit, percentDimension, toStrength } from "./units";

const NUM = String.raw`(\d+(?:\.\d+)?)`;
const LETTER_UNIT = String.raw`(mg|mcg|µg|μg|micrograms?|gms?|grams?|g|i\.u\.?|iu|units?)(?![\p{L}])`;
const PERCENT = String.raw`(%)\s*(w\s*/\s*w|w\s*/\s*v|v\s*/\s*v)?`;
const PER_VOLUME = String.raw`(?:\s*(?:/|per)\s*(\d+(?:\.\d+)?)?\s*ml(?![\p{L}]))?`;

/** Global pattern for one strength phrase inside lower-case text. */
export const STRENGTH_PATTERN = new RegExp(
  String.raw`(?<![\p{L}\p{N}.])${NUM}\s*(?:${LETTER_UNIT}|${PERCENT})${PER_VOLUME}`,
  "gu",
);

/** Values sharing one unit after the last value: "0.5/20 mg", "0.05/2%". */
const SLASH_GROUP = new RegExp(
  String.raw`^(\d+(?:\.\d+)?(?:\s*/\s*\d+(?:\.\d+)?)+)\s*((?:mg|mcg|µg|μg|gms?|g|iu|units?)(?![\p{L}])|%\s*(?:w\s*/\s*w|w\s*/\s*v|v\s*/\s*v)?)$`,
  "u",
);

/** A plus group needs at least two values. */
const MIN_GROUP_VALUES = 2;

/** Bare number not followed by a unit (used to detect UNIT_MISSING). */
export const BARE_NUMBER = /(?<![\p{L}\p{N}.:/])\d+(?:\.\d+)?(?![\p{L}\p{N}.%:/])/u;

/** One parsed strength phrase before slot assignment. */
export interface StrengthPhrase {
  readonly strength: Strength;
  readonly volumeMl: Rational | null;
  readonly start: number;
  readonly end: number;
}

/** Why a strength phrase could not be used. */
export type StrengthProblem = "PERCENT_BASIS_MISSING" | "UNKNOWN_UNIT" | "ZERO_VALUE";

/** Convert one regex match into a strength phrase or a problem code. */
function phraseFromMatch(match: RegExpExecArray): StrengthPhrase | StrengthProblem {
  const [, numText, unitText, percent, basis, volumeText] = match;
  const value = parseDecimal(numText ?? "");
  if (value === null || !isPositive(value)) {
    return "ZERO_VALUE";
  }
  let strength: Strength;
  if (percent === undefined) {
    const unit = canonicalUnit(unitText ?? "");
    if (unit === null) {
      return "UNKNOWN_UNIT";
    }
    strength = toStrength(value, unit);
  } else {
    const dim = percentDimension(basis ?? "");
    if (dim === null) {
      return "PERCENT_BASIS_MISSING";
    }
    strength = { dim, amount: value };
  }
  const hasVolume = /(?:\/|per)\s*(?:\d+(?:\.\d+)?)?\s*ml/u.test(match[0]);
  const volume = volumeText === undefined ? rational(1n) : parseDecimal(volumeText);
  if (hasVolume && (volume === null || !isPositive(volume))) {
    return "ZERO_VALUE";
  }
  return { strength, volumeMl: hasVolume ? volume : null, start: match.index, end: match.index + match[0].length };
}

/** Find every strength phrase in lower-case text, in order; problems are reported. */
export function findStrengths(text: string): (StrengthPhrase | StrengthProblem)[] {
  return [...text.matchAll(STRENGTH_PATTERN)].map(phraseFromMatch);
}

/** Parse a whole string that must be exactly one strength phrase; null if it is not. */
export function parseSingleStrength(text: string): StrengthPhrase | StrengthProblem | null {
  const trimmed = text.trim();
  const found = [...trimmed.matchAll(STRENGTH_PATTERN)];
  const first = found[0];
  if (found.length !== 1 || first?.[0].length !== trimmed.length) {
    return null;
  }
  return phraseFromMatch(first);
}

/** All phrases, or the first problem or null found among them. */
function collect(items: readonly (StrengthPhrase | StrengthProblem | null)[]): StrengthPhrase[] | StrengthProblem | null {
  const phrases: StrengthPhrase[] = [];
  for (const item of items) {
    if (item === null || typeof item === "string") {
      return item;
    }
    phrases.push(item);
  }
  return phrases;
}

/** Parse a value group ("0.5/20 mg", "25/ 20Mg", "200mg + 50mg"); null if not a group. */
export function parseValueGroup(text: string): StrengthPhrase[] | StrengthProblem | null {
  const trimmed = text.trim();
  const slash = SLASH_GROUP.exec(trimmed);
  if (slash !== null) {
    const [, valueText, unitText] = slash;
    const unit = unitText ?? "";
    const values = (valueText ?? "").split("/").map((value) => value.trim());
    return collect(values.map((value) => parseSingleStrength(`${value} ${unit}`) ?? "UNKNOWN_UNIT"));
  }
  const parts = trimmed.split(/\s*\+\s*/u);
  return parts.length < MIN_GROUP_VALUES ? null : collect(parts.map(parseSingleStrength));
}

/** Convert a phrase to its StrengthSet slot: per-ml when a volume is given, else total. */
export function phraseToSet(phrase: StrengthPhrase): StrengthSet {
  if (phrase.volumeMl === null) {
    return { total: phrase.strength, perMl: null };
  }
  return { total: null, perMl: { dim: phrase.strength.dim, amount: div(phrase.strength.amount, phrase.volumeMl) } };
}
