/**
 * @file Service worker file per build directory.
 */
import { expect, test } from "vitest";
import { swFileName } from "../sw-file";

test.each([
  [undefined, "sw.js"],
  [".next", "sw.js"],
  [".next-builder", "sw-builder.js"],
  [".next-designer", "sw-designer.js"],
  ["../evil", "sw.js"],
  [".next-UPPER", "sw.js"],
])("swFileName(%j) = %j", (dir, name) => {
  expect(swFileName(dir)).toBe(name);
});
