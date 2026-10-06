/**
 * @file Unit canonicalisation with exact conversion factors.
 * Mass converts exactly between g, mg and mcg (canonical mg). IU, units and each
 * percent basis are their own dimensions and never convert into anything else.
 */
import { mul, rational } from "./rational";
import type { Dimension, Rational, Strength } from "./types";

const MG_PER_G = 1000n;
const MCG_PER_MG = 1000n;

/** A recognised strength unit: its dimension and factor to the canonical unit. */
export interface UnitInfo {
  readonly dim: Dimension;
  readonly factor: Rational;
}

const MASS_UNITS: Readonly<Record<string, Rational>> = {
  mg: rational(1n),
  mcg: rational(1n, MCG_PER_MG),
  "µg": rational(1n, MCG_PER_MG),
  "μg": rational(1n, MCG_PER_MG),
  microgram: rational(1n, MCG_PER_MG),
  micrograms: rational(1n, MCG_PER_MG),
  g: rational(MG_PER_G),
  gm: rational(MG_PER_G),
  gms: rational(MG_PER_G),
  gram: rational(MG_PER_G),
  grams: rational(MG_PER_G),
};

const COUNT_UNITS: Readonly<Record<string, Dimension>> = {
  iu: "iu",
  "i.u.": "iu",
  "i.u": "iu",
  unit: "units",
  units: "units",
};

const PERCENT_BASES: Readonly<Record<string, Dimension>> = {
  "w/w": "percent_ww",
  "w/v": "percent_wv",
  "v/v": "percent_vv",
};

const VOLUME_UNITS = new Set(["ml", "millilitre", "milliliter", "millilitres", "milliliters"]);

/** Canonicalise a unit string ("Mg", "MCG", "gm", "IU", "units"); null if unknown. */
export function canonicalUnit(unitText: string): UnitInfo | null {
  const key = unitText.trim().toLowerCase();
  const mass = MASS_UNITS[key];
  if (mass !== undefined) {
    return { dim: "mass", factor: mass };
  }
  const count = COUNT_UNITS[key];
  return count === undefined ? null : { dim: count, factor: rational(1n) };
}

/** Map a percent basis ("w/w", "W / V", "% w/v") to its dimension; null if absent/unknown. */
export function percentDimension(basisText: string): Dimension | null {
  const key = basisText.toLowerCase().replace(/[%\s]/gu, "");
  return PERCENT_BASES[key] ?? null;
}

/** True for "ml" and its spellings (the only volume unit for concentrations). */
export function isVolumeUnit(unitText: string): boolean {
  return VOLUME_UNITS.has(unitText.trim().toLowerCase());
}

/** Build a strength from a value and a recognised unit (value converted exactly). */
export function toStrength(value: Rational, unit: UnitInfo): Strength {
  return { dim: unit.dim, amount: mul(value, unit.factor) };
}
