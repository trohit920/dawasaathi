/**
 * @file Typed entry builds an S4-shaped Reading: only complete rows, trimmed, no price,
 * and the dosage form only when chosen.
 */
import { expect, test } from "vitest";
import { readingProblems } from "@/lib/match/reading";
import { DosageForm } from "@/lib/match/types";
import { DOSAGE_CHOICES } from "../../confirm/options";
import { EMPTY_ROW, filledRows, typedReading } from "../typed-reading";

const TABLET = DOSAGE_CHOICES.find((c) => c.form === DosageForm.Tablet && !c.filmCoated)?.key ?? "";

test.each([
  ["empty rows", [EMPTY_ROW], 0],
  ["name without strength", [{ ...EMPTY_ROW, molecule: "Metformin" }], 0],
  ["one complete row", [{ molecule: " Metformin ", value: "500", unit: "mg" }], 1],
  ["complete and empty", [{ molecule: "Metformin", value: "500", unit: "mg" }, EMPTY_ROW], 1],
])("%s gives %i components", (_, rows, n) => {
  expect(filledRows(rows)).toHaveLength(n);
  expect(typedReading(rows, TABLET).components).toHaveLength(n);
});

test("trims names and leaves the price empty", () => {
  const r = typedReading([{ molecule: " Metformin ", value: " 500 ", unit: "mg" }], TABLET);
  expect(r.components[0]?.molecule).toBe("Metformin");
  expect(r.components[0]?.value).toBe("500");
  expect(r.price.mrp).toBeNull();
});

test("no dosage chosen blocks confirmation on S4", () => {
  const r = typedReading([{ molecule: "Metformin", value: "500", unit: "mg" }], "");
  expect(r.dosage).toBeNull();
  expect(readingProblems(r).length).toBeGreaterThan(0);
});

test("a complete typed reading has no blocking problem", () => {
  expect(readingProblems(typedReading([{ molecule: "Metformin", value: "500", unit: "mg" }], TABLET))).toEqual([]);
});
