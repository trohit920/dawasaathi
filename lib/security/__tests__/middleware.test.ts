/**
 * @file Unknown-locale routing decision (pure part of the middleware).
 */
import { expect, test } from "vitest";
import { isUnknownLocalePath } from "../../../middleware";

test.each([
  ["/", false],
  ["/en", false],
  ["/hi/demo", false],
  ["/api/scan", false],
  ["/icon.png", false],
  ["/xx", true],
  ["/xx/demo", true],
  ["/EN", true],
  ["/wp-admin", true],
])("isUnknownLocalePath(%s) = %s", (path, expected) => {
  expect(isUnknownLocalePath(path)).toBe(expected);
});
