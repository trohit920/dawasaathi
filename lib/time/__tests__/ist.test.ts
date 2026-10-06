/**
 * @file IST formatting tests (fixed timestamps).
 */
import { expect, test } from "vitest";
import { formatIst, formatIstDate } from "../ist";

test("UTC afternoon is IST evening the same day", () => {
  expect(formatIst("2026-10-04T14:17:21Z")).toMatch(/4 Oct 2026.*7:47/u);
});

test("UTC 18:30 rolls to the next IST day", () => {
  expect(formatIstDate("2026-10-04T18:30:00Z")).toMatch(/5 Oct 2026/u);
});

test("invalid input gives an empty string", () => {
  expect(formatIst("not a date")).toBe("");
  expect(formatIstDate("")).toBe("");
});

test("other locale tags render in their script", () => {
  expect(formatIstDate("2026-10-04T14:17:21Z", "hi-IN")).toContain("2026");
});
