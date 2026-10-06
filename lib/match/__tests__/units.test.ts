/**
 * @file Exact rational arithmetic and unit canonicalisation.
 */
import { expect, test } from "vitest";
import { cmp, div, eq, fromFractionString, mul, parseDecimal, rational, sub, toFractionString } from "../rational";
import { canonicalUnit, percentDimension, toStrength } from "../units";

test.each([
  ["500", "500"],
  ["0.5", "1/2"],
  ["12.50", "25/2"],
  ["0.005", "1/200"],
  ["007", "7"],
])("parseDecimal(%s) = %s", (text, expected) => {
  const value = parseDecimal(text);
  expect(value === null ? null : toFractionString(value)).toBe(expected);
});

test.each(["", "-5", "1e3", "NaN", "5.", ".5", "1,5", "5 mg"])("parseDecimal rejects %j", (text) => {
  expect(parseDecimal(text)).toBeNull();
});

test.each([
  ["mg", "1"],
  ["Mg", "1"],
  ["MG", "1"],
  ["mcg", "1/1000"],
  ["µg", "1/1000"],
  ["μg", "1/1000"],
  ["g", "1000"],
  ["gm", "1000"],
  ["gms", "1000"],
])("mass unit %s has factor %s", (unit, factor) => {
  const info = canonicalUnit(unit);
  expect(info?.dim).toBe("mass");
  expect(info === null ? null : toFractionString(info.factor)).toBe(factor);
});

test.each([
  ["IU", "iu"],
  ["i.u.", "iu"],
  ["units", "units"],
  ["Unit", "units"],
])("count unit %s is dimension %s", (unit, dim) => {
  expect(canonicalUnit(unit)?.dim).toBe(dim);
});

test.each(["ml", "grains", "tsp", ""])("unknown strength unit %j", (unit) => {
  expect(canonicalUnit(unit)).toBeNull();
});

test.each([
  ["w/w", "percent_ww"],
  ["% W / V", "percent_wv"],
  ["v/v", "percent_vv"],
  ["", null],
  ["w/x", null],
])("percent basis %j -> %s", (basis, dim) => {
  expect(percentDimension(basis)).toBe(dim);
});

test.each([
  ["0.5", "g", "500"],
  ["1000", "mcg", "1"],
  ["1", "gm", "1000"],
  ["2.5", "mg", "5/2"],
])("T19 %s %s = %s mg exactly", (value, unit, mg) => {
  const info = canonicalUnit(unit);
  const amount = parseDecimal(value);
  expect(info).not.toBeNull();
  expect(amount).not.toBeNull();
  if (info !== null && amount !== null) {
    expect(toFractionString(toStrength(amount, info).amount)).toBe(mg);
  }
});

test("rational arithmetic is exact and normalised", () => {
  const third = rational(1n, 3n);
  expect(eq(mul(third, rational(3n)), rational(1n))).toBe(true);
  expect(toFractionString(div(rational(125n), rational(5n)))).toBe("25");
  expect(toFractionString(sub(rational(1n, 2n), rational(1n, 3n)))).toBe("1/6");
  expect(rational(2n, -4n)).toEqual({ num: -1n, den: 2n });
  expect(cmp(rational(1n, 3n), rational(1n, 2n))).toBe(-1);
  expect(cmp(rational(2n, 4n), rational(1n, 2n))).toBe(0);
});

test.each(["3/4", "-1/2", "7"])("fraction string round trip %s", (text) => {
  const value = fromFractionString(text);
  expect(value === null ? null : toFractionString(value)).toBe(text);
});

test.each(["1/0", "a/b", "1/2/3", ""])("fromFractionString rejects %j", (text) => {
  expect(fromFractionString(text)).toBeNull();
});
