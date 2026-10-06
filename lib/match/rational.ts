/**
 * @file Exact rational arithmetic on bigint, used for every strength and price ratio.
 * Values are kept in lowest terms with a positive denominator, so structural equality
 * of num/den is numeric equality.
 */
import { ParseError } from "./errors";
import type { Rational } from "./types";

const ZERO = 0n;
const ONE = 1n;
const TEN = 10n;
const MAX_FRACTION_PARTS = 2;
const DECIMAL_PATTERN = /^(\d+)(?:\.(\d+))?$/u;

/** Greatest common divisor of two bigints (non-negative). */
function gcd(a: bigint, b: bigint): bigint {
  let x = a < ZERO ? -a : a;
  let y = b < ZERO ? -b : b;
  while (y !== ZERO) {
    [x, y] = [y, x % y];
  }
  return x;
}

/** Build a rational in lowest terms; throws ParseError on a zero denominator. */
export function rational(num: bigint, den: bigint = ONE): Rational {
  if (den === ZERO) {
    throw new ParseError("ZERO_DENOMINATOR", "rational denominator is zero");
  }
  const sign = den < ZERO ? -ONE : ONE;
  const divisor = gcd(num, den) || ONE;
  return { num: (sign * num) / divisor, den: (sign * den) / divisor };
}

/** Parse a non-negative decimal string ("12.5", "0.25", "500") exactly; null if invalid. */
export function parseDecimal(text: string): Rational | null {
  const match = DECIMAL_PATTERN.exec(text.trim());
  if (match === null) {
    return null;
  }
  const [, wholeText, fractionText] = match;
  const whole = wholeText ?? "0";
  const fraction = fractionText ?? "";
  const scale = TEN ** BigInt(fraction.length);
  return rational(BigInt(whole + fraction), scale);
}

/** Multiply two rationals. */
export function mul(a: Rational, b: Rational): Rational {
  return rational(a.num * b.num, a.den * b.den);
}

/** Divide a by b; throws ParseError when b is zero. */
export function div(a: Rational, b: Rational): Rational {
  return rational(a.num * b.den, a.den * b.num);
}

/** Subtract b from a. */
export function sub(a: Rational, b: Rational): Rational {
  return rational(a.num * b.den - b.num * a.den, a.den * b.den);
}

/** Exact equality. */
export function eq(a: Rational, b: Rational): boolean {
  return a.num === b.num && a.den === b.den;
}

/** Compare: negative if a is less than b, zero if equal, positive if greater. */
export function cmp(a: Rational, b: Rational): number {
  const diff = a.num * b.den - b.num * a.den;
  if (diff === ZERO) {
    return 0;
  }
  return diff < ZERO ? -1 : 1;
}

/** True when the value is strictly greater than zero. */
export function isPositive(a: Rational): boolean {
  return a.num > ZERO;
}

/** Render as a plain decimal if finite, else "num/den" (for logs and serialisation). */
export function toFractionString(a: Rational): string {
  return a.den === ONE ? a.num.toString() : `${a.num.toString()}/${a.den.toString()}`;
}

/** Parse the output of toFractionString back to a rational; null if malformed. */
export function fromFractionString(text: string): Rational | null {
  const parts = text.split("/");
  const [numText, denText] = parts;
  if (numText === undefined || parts.length > MAX_FRACTION_PARTS || !/^-?\d+$/u.test(numText)) {
    return null;
  }
  if (denText !== undefined && !/^\d+$/u.test(denText)) {
    return null;
  }
  const den = denText === undefined ? ONE : BigInt(denText);
  return den === ZERO ? null : rational(BigInt(numText), den);
}

/** Convert to a JS number for display only (never for comparisons). */
export function toNumber(a: Rational): number {
  return Number(a.num) / Number(a.den);
}
