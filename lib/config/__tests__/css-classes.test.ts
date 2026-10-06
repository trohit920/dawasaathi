/**
 * @file Stale-CSS build check helpers.
 */
import { expect, test } from "vitest";
import { arbitraryUtilities, cssSelectorFor, missingUtilities } from "../css-classes";

test("finds arbitrary utilities in static and template class strings, without variants", () => {
  const tsx = 'const a = <li className="grid grid-cols-[2rem_6.5rem_1fr] md:grid-cols-[2rem_9rem_1fr] p-4" />; const b = <p className={`text-[1.625rem] ${x}`} />;';
  expect(arbitraryUtilities(tsx)).toEqual(["grid-cols-[2rem_6.5rem_1fr]", "grid-cols-[2rem_9rem_1fr]", "text-[1.625rem]"]);
});

test("selector escaping matches Tailwind output and missing classes are reported", () => {
  expect(cssSelectorFor("text-[1.625rem]")).toBe(".text-\\[1\\.625rem\\]");
  const css = ".text-\\[1\\.625rem\\]{font-size:1.625rem}";
  expect(missingUtilities(["text-[1.625rem]", "grid-cols-[2rem_9rem_1fr]"], css)).toEqual(["grid-cols-[2rem_9rem_1fr]"]);
});

test("a utility used only behind a variant is found in its escaped variant selector", () => {
  expect(missingUtilities(["grid-cols-[7fr_5fr]"], "@media (min-width:48rem){.md\\:grid-cols-\\[7fr_5fr\\]{grid-template-columns:7fr 5fr}}")).toEqual([]);
  expect(missingUtilities(["grid-cols-[7fr_5fr]"], ".xgrid-cols-\\[7fr_5fr\\]{}")).toEqual(["grid-cols-[7fr_5fr]"]);
});
