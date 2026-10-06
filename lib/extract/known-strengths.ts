/**
 * @file Catalogue strengths per molecule for the "please check this strength" hint (pure).
 * Mass strengths are written as "<decimal> mg" on both sides so "0.5 g" and "500 mg"
 * agree; other dimensions are left as printed. A hint only asks the user to look again;
 * it never changes the reading or the match.
 */
import type { CatalogueIndex } from "../match/catalogue-index";
import { parsers } from "../match/normalise-extraction";
import type { Rational } from "../match/types";
import type { KnownStrengths } from "./extract";

const MAX_DECIMALS = 6;
const TEN = 10n;

/** Exact decimal text of a rational with a terminating expansion, or null. */
export function decimalText(r: Rational): string | null {
  for (let places = 0; places <= MAX_DECIMALS; places += 1) {
    const scaled = r.num * TEN ** BigInt(places);
    if (scaled % r.den === 0n) {
      const digits = (scaled / r.den).toString().padStart(places + 1, "0");
      return places === 0 ? digits : `${digits.slice(0, -places)}.${digits.slice(-places)}`.replace(/\.?0+$/u, "");
    }
  }
  return null;
}

/** "<decimal> mg" for a mass strength, otherwise the printed "<value> <unit>". */
export function strengthLabel(value: string, unit: string): string {
  const s = parsers.strength(value, unit);
  const mass = parsers.isInvalid(s) || s.total?.dim !== "mass" ? null : decimalText(s.total.amount);
  return mass === null ? `${value} ${unit}` : `${mass} mg`;
}

/** Known strengths per canonical molecule from the parsed catalogue. */
export function knownStrengths(index: CatalogueIndex): KnownStrengths {
  const table = new Map<string, Set<string>>();
  for (const product of [...index.byKey.values()].flat()) {
    for (const c of product.composition.components) {
      const total = c.strength.total;
      const text = total?.dim === "mass" ? decimalText(total.amount) : null;
      if (text === null) continue;
      table.set(c.molecule, (table.get(c.molecule) ?? new Set()).add(`${text} mg`));
    }
  }
  return (molecule) => table.get(molecule) ?? null;
}
