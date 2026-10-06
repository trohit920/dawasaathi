/**
 * @file Per-unit pricing and savings, in integer paise and exact rationals.
 * Pack sizes are parsed from free text ("10's", "Ten Tablets in Mono-Pack", "60 ml
 * Bottle"); a saving percentage is shown only when both prices are listed, the units
 * are the same kind, and the generic is cheaper. Never NaN, never negative.
 */
import { MatchInputError } from "./errors";
import { cmp, div, isPositive, mul, parseDecimal, rational, sub } from "./rational";
import type { CatalogueRow, Rational } from "./types";

const PAISE_PER_RUPEE = 100;
const PERCENT = 100n;
const UNCOUNTABLE_SORT_KEY = Number.MAX_SAFE_INTEGER;
/** Word numerals in order; the count is the index plus one. */
const WORD_NUMBERS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const COUNT_PATTERN = /^(\d+)\s*['\u2019\u2018`]?\s*s\b/iu;
const WORD_COUNT_PATTERN = /^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b.*\bmono-?\s?pack\b/iu;
const PAIR_PATTERN = /^(?:1\s*)?pair\b/iu;
const VOLUME_PATTERN = /^(\d+(?:\.\d+)?)\s*ml\b/iu;
const MASS_PATTERN = /^(\d+(?:\.\d+)?)\s*(?:g|gm|gms)\b/iu;
const PAIR_COUNT = 2;
const HALF_UP_FACTOR = 2n;
const PAISE_DIGITS = 2;

/** A pack size: countable units, a volume (ml), a mass (g) or uncountable text. */
export type PackSize =
  | { readonly kind: "count"; readonly count: number }
  | { readonly kind: "volume"; readonly ml: Rational }
  | { readonly kind: "mass"; readonly grams: Rational }
  | { readonly kind: "uncountable" };

/** Unit kind a per-unit price refers to. */
export type UnitKind = "unit" | "ml" | "g";

/** Parse a catalogue unitSize string. */
export function parsePackSize(unitSize: string): PackSize {
  const text = unitSize.normalize("NFKC").replace(/\s+/gu, " ").trim();
  const count = COUNT_PATTERN.exec(text);
  if (count !== null) {
    const value = Number(count[1]);
    return value > 0 ? { kind: "count", count: value } : { kind: "uncountable" };
  }
  const word = WORD_COUNT_PATTERN.exec(text);
  if (word !== null) {
    return { kind: "count", count: WORD_NUMBERS.indexOf((word[1] ?? "").toLowerCase()) + 1 };
  }
  if (PAIR_PATTERN.test(text)) {
    return { kind: "count", count: PAIR_COUNT };
  }
  const volume = VOLUME_PATTERN.exec(text);
  const ml = volume === null ? null : parseDecimal(volume[1] ?? "");
  if (ml !== null && isPositive(ml)) {
    return { kind: "volume", ml };
  }
  const mass = MASS_PATTERN.exec(text);
  const grams = mass === null ? null : parseDecimal(mass[1] ?? "");
  return grams !== null && isPositive(grams) ? { kind: "mass", grams } : { kind: "uncountable" };
}

/** Convert a rupee amount (finite, not negative) to integer paise; null when invalid. */
export function toPaise(rupees: number): bigint | null {
  if (!Number.isFinite(rupees) || rupees < 0) {
    return null;
  }
  return BigInt(Math.round(rupees * PAISE_PER_RUPEE));
}

/** Parse a printed decimal rupee string ("45.50") to paise exactly; null when invalid. */
export function decimalToPaise(text: string): bigint | null {
  const value = parseDecimal(text);
  if (value === null) {
    return null;
  }
  const paise = mul(value, rational(BigInt(PAISE_PER_RUPEE)));
  return paise.den === 1n ? paise.num : null;
}

/** Per-unit price (paise per unit, ml or g) for a pack; null if uncountable. */
export function perUnit(packPaise: bigint, pack: PackSize): { price: Rational; unit: UnitKind } | null {
  const total = rational(packPaise);
  switch (pack.kind) {
    case "count":
      return pack.count > 0 ? { price: div(total, rational(BigInt(pack.count))), unit: "unit" } : null;
    case "volume":
      return { price: div(total, pack.ml), unit: "ml" };
    case "mass":
      return { price: div(total, pack.grams), unit: "g" };
    case "uncountable":
      return null;
  }
}

/** Sort key for ordering matched generics by per-unit price (cheapest first). */
export function genericPerUnitSortKey(row: CatalogueRow): number {
  const paise = toPaise(row.mrp);
  const unit = paise === null || paise === 0n ? null : perUnit(paise, parsePackSize(row.unitSize));
  return unit === null ? UNCOUNTABLE_SORT_KEY : Number(unit.price.num) / Number(unit.price.den);
}

/** Branded price as read from the strip. */
export interface BrandedPrice {
  readonly mrpInr: string | null;
  readonly appliesTo: "pack" | "unit" | "unknown";
  readonly packCount: number | null;
  readonly packVolumeMl: string | null;
}

/** Outcome of comparing the generic with the branded price. */
export type Savings =
  | { readonly kind: "percent"; readonly percent: number; readonly perUnitSaving: Rational; readonly unit: UnitKind }
  | { readonly kind: "noSaving" }
  | { readonly kind: "priceNotListed" }
  | { readonly kind: "brandedPriceMissing" }
  | { readonly kind: "notComparable" };

/** Full price comparison shown on the result screen. */
export interface PriceComparison {
  readonly genericPackPaise: bigint | null;
  readonly genericPerUnit: { readonly price: Rational; readonly unit: UnitKind } | null;
  readonly brandedPerUnit: { readonly price: Rational; readonly unit: UnitKind } | null;
  readonly savings: Savings;
}

/** Per-unit branded price from the strip, or null when it cannot be derived. */
function brandedPerUnit(branded: BrandedPrice): { price: Rational; unit: UnitKind } | null {
  const paise = branded.mrpInr === null ? null : decimalToPaise(branded.mrpInr);
  if (paise === null || paise === 0n) {
    return null;
  }
  if (branded.appliesTo === "unit") {
    return { price: rational(paise), unit: "unit" };
  }
  if (branded.appliesTo !== "pack") {
    return null;
  }
  if (branded.packCount !== null && Number.isInteger(branded.packCount) && branded.packCount > 0) {
    return perUnit(paise, { kind: "count", count: branded.packCount });
  }
  const ml = branded.packVolumeMl === null ? null : parseDecimal(branded.packVolumeMl);
  return ml !== null && isPositive(ml) ? perUnit(paise, { kind: "volume", ml }) : null;
}

/** Savings percentage, rounded down so it is never overstated; 0..100. */
export function savingsPercent(generic: Rational, branded: Rational): number {
  const saving = sub(branded, generic);
  const ratio = div(mul(saving, rational(PERCENT)), branded);
  return Number(ratio.num / ratio.den);
}

/** Compare a catalogue generic with the branded price read from the strip. */
export function comparePrices(row: CatalogueRow, branded: BrandedPrice): PriceComparison {
  const packPaise = toPaise(row.mrp);
  const generic = packPaise === null || packPaise === 0n ? null : perUnit(packPaise, parsePackSize(row.unitSize));
  const brand = brandedPerUnit(branded);
  const base = { genericPackPaise: packPaise === 0n ? null : packPaise, genericPerUnit: generic, brandedPerUnit: brand };
  if (packPaise === null || packPaise === 0n) {
    return { ...base, savings: { kind: "priceNotListed" } };
  }
  if (brand === null) {
    return { ...base, savings: { kind: "brandedPriceMissing" } };
  }
  if (generic?.unit !== brand.unit) {
    return { ...base, savings: { kind: "notComparable" } };
  }
  if (cmp(generic.price, brand.price) >= 0) {
    return { ...base, savings: { kind: "noSaving" } };
  }
  const percent = savingsPercent(generic.price, brand.price);
  if (percent === 0) {
    // A saving below 1% floors to 0: report it as no meaningful saving, never "Save 0%".
    return { ...base, savings: { kind: "noSaving" } };
  }
  return { ...base, savings: { kind: "percent", percent, perUnitSaving: sub(brand.price, generic.price), unit: brand.unit } };
}

/** Price for n units (for the "for 30 units" line); exact rational paise. */
export function priceForUnits(price: Rational, units: number): Rational {
  if (!Number.isFinite(units)) {
    throw new MatchInputError("UNITS_NOT_FINITE", `units must be a finite number, got ${String(units)}`);
  }
  return mul(price, rational(BigInt(Math.max(0, Math.trunc(units)))));
}

/** Format rational paise as rupees with two decimals, rounding half up ("Rs 4.50"). */
export function formatRupees(paise: Rational): string {
  const rounded = (paise.num * HALF_UP_FACTOR + paise.den) / (paise.den * HALF_UP_FACTOR);
  const rupees = rounded / BigInt(PAISE_PER_RUPEE);
  const rest = (rounded % BigInt(PAISE_PER_RUPEE)).toString().padStart(PAISE_DIGITS, "0");
  return `Rs ${rupees.toString()}.${rest}`;
}
