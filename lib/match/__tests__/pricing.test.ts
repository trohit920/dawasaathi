/**
 * @file Pack-size parsing, paise conversion and savings (T31-T35).
 */
import { expect, test } from "vitest";
import {
  comparePrices,
  decimalToPaise,
  formatRupees,
  parsePackSize,
  priceForUnits,
  savingsPercent,
  toPaise,
  type BrandedPrice,
} from "../pricing";
import { MatchInputError } from "../errors";
import { rational, toFractionString } from "../rational";
import type { CatalogueRow } from "../types";

test.each([
  ["10's", "count:10"],
  ["15 's", "count:15"],
  ["60's in Bottle", "count:60"],
  ["10's Blister", "count:10"],
  ["Ten Tablets in Mono-Pack", "count:10"],
  ["Four Capsules in Mono-pack", "count:4"],
  ["Pair", "count:2"],
  ["60 ml Bottle", "volume:60"],
  ["5ml Drops", "volume:5"],
  ["2 ML", "volume:2"],
  ["16.7 ml Vial", "volume:167/10"],
  ["30 gm Tube", "mass:30"],
  ["15g", "mass:15"],
  ["Vial & Wfi", "uncountable"],
  ["1 Roll", "uncountable"],
  ["0's", "uncountable"],
  ["", "uncountable"],
])("parsePackSize(%j) = %s", (text, expected) => {
  const pack = parsePackSize(text);
  const rendered =
    pack.kind === "count" ? `count:${String(pack.count)}`
    : pack.kind === "volume" ? `volume:${toFractionString(pack.ml)}`
    : pack.kind === "mass" ? `mass:${toFractionString(pack.grams)}`
    : "uncountable";
  expect(rendered).toBe(expected);
});

test.each([
  [4.5, 450n],
  [0, 0n],
  [12.4, 1240n],
  [0.1 + 0.2, 30n],
  [-1, null],
  [Number.NaN, null],
  [Number.POSITIVE_INFINITY, null],
])("toPaise(%s) = %s", (rupees, expected) => {
  expect(toPaise(rupees)).toBe(expected);
});

test.each([
  ["45.00", 4500n],
  ["45.5", 4550n],
  ["7", 700n],
  ["0.005", null],
  ["abc", null],
])("decimalToPaise(%s) = %s", (text, expected) => {
  expect(decimalToPaise(text)).toBe(expected);
});

const generic = (mrp: number, unitSize: string): CatalogueRow => ({ drugCode: 1, genericName: "x", groupName: "g", unitSize, mrp });
const branded = (mrpInr: string | null, packCount: number | null, packVolumeMl: string | null = null, appliesTo: BrandedPrice["appliesTo"] = "pack"): BrandedPrice => ({ mrpInr, appliesTo, packCount, packVolumeMl });

test("T31 strip of 15 vs catalogue 10's: per-unit prices are exact", () => {
  const result = comparePrices(generic(9, "10's"), branded("45.00", 15));
  expect(result.genericPerUnit && toFractionString(result.genericPerUnit.price)).toBe("90");
  expect(result.brandedPerUnit && toFractionString(result.brandedPerUnit.price)).toBe("300");
  expect(result.savings).toMatchObject({ kind: "percent", percent: 70, unit: "unit" });
});

test.each([
  ["T32 catalogue mrp 0 -> price not listed", generic(0, "10's"), branded("45.00", 10), "priceNotListed"],
  ["T33 branded MRP missing", generic(9, "10's"), branded(null, 10), "brandedPriceMissing"],
  ["T33 branded MRP zero", generic(9, "10's"), branded("0", 10), "brandedPriceMissing"],
  ["T33 branded pack count unknown", generic(9, "10's"), branded("45.00", null), "brandedPriceMissing"],
  ["T33 MRP applies to unknown", generic(9, "10's"), branded("45.00", 10, null, "unknown"), "brandedPriceMissing"],
  ["T34 generic dearer -> noSaving", generic(90, "10's"), branded("45.00", 10), "noSaving"],
  ["T34 equal price -> noSaving", generic(45, "10's"), branded("45.00", 10), "noSaving"],
  ["T35 ml vs ml compares per ml", generic(21, "60 ml Bottle"), branded("70.00", null, "100"), "percent"],
  ["T35 ml vs vial -> pack prices only", generic(150, "Vial & Wfi"), branded("300.00", null, "10"), "notComparable"],
  ["T35 tablets vs ml -> not comparable", generic(9, "10's"), branded("70.00", null, "100"), "notComparable"],
  ["unit MRP on strip", generic(9, "10's"), branded("3.00", null, null, "unit"), "percent"],
])("%s", (_label, row, price, kind) => {
  expect(comparePrices(row, price).savings.kind).toBe(kind);
});

test("T35 per-ml saving percent", () => {
  const result = comparePrices(generic(21, "60 ml Bottle"), branded("70.00", null, "100"));
  expect(result.savings).toMatchObject({ kind: "percent", percent: 50, unit: "ml" });
});

test.each([
  [rational(90n), rational(300n), 70],
  [rational(1n), rational(3n), 66],
  [rational(299n), rational(300n), 0],
  [rational(0n), rational(300n), 100],
])("savingsPercent rounds down: %o vs %o = %d", (genericPrice, brandedPrice, expected) => {
  expect(savingsPercent(genericPrice, brandedPrice)).toBe(expected);
});

test.each([
  [rational(450n), "Rs 4.50"],
  [rational(1n, 3n), "Rs 0.00"],
  [rational(2n, 3n), "Rs 0.01"],
  [rational(4825n, 10n), "Rs 4.83"],
  [rational(100000n), "Rs 1000.00"],
])("formatRupees(%o) = %s", (paise, expected) => {
  expect(formatRupees(paise)).toBe(expected);
});

test("priceForUnits multiplies exactly and clamps negatives", () => {
  expect(toFractionString(priceForUnits(rational(90n), 30))).toBe("2700");
  expect(toFractionString(priceForUnits(rational(1n, 3n), 30))).toBe("10");
  expect(toFractionString(priceForUnits(rational(90n), -5))).toBe("0");
});

test.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])("priceForUnits(%s) throws a typed MatchInputError", (units) => {
  expect(() => priceForUnits(rational(90n), units)).toThrow(MatchInputError);
});

test.each([["7’s", 7], ["7‘s", 7], ["7`s", 7]])("curly or odd apostrophe pack %j counts %d units", (text, count) => {
  expect(parsePackSize(text)).toEqual({ kind: "count", count });
});

test("a saving below 1% is reported as no saving, never 'Save 0%'", () => {
  const row = { drugCode: 1, genericName: "x", groupName: "g", unitSize: "10's", mrp: 99.5 };
  expect(comparePrices(row, { mrpInr: "100", appliesTo: "pack", packCount: 10, packVolumeMl: null }).savings.kind).toBe("noSaving");
  expect(comparePrices(row, { mrpInr: "101", appliesTo: "pack", packCount: 10, packVolumeMl: null }).savings).toMatchObject({ kind: "percent", percent: 1 });
});
