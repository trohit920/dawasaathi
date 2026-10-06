/**
 * @file Data version parsing and age thresholds (pure, fixed timestamps).
 */
import { expect, test } from "vitest";
import { CatalogueError } from "../../match/errors";
import { DROP_PERCENT_DAYS, dataVersion, freshness, freshnessOrExpired, showsSavingPercent, STALE_BANNER_DAYS } from "../freshness";

const FETCHED = "2026-10-04T15:17:13Z";
const daysLater = (days: number, extraMs = 0): Date => new Date(Date.parse(FETCHED) + days * 86_400_000 + extraMs);

test("thresholds are the contract values", () => {
  expect([STALE_BANNER_DAYS, DROP_PERCENT_DAYS]).toEqual([45, 120]);
});

test.each([
  [0, "fresh"],
  [44, "fresh"],
  [45, "stale"],
  [119, "stale"],
  [120, "expired"],
  [400, "expired"],
] as const)("%i days old is %s", (days, state) => {
  expect(freshness(FETCHED, daysLater(days))).toEqual({ state, ageDays: days });
});

test("age is whole elapsed days: one millisecond short of 45 days is still 44", () => {
  expect(freshness(FETCHED, daysLater(45, -1))).toEqual({ state: "fresh", ageDays: 44 });
});

test("up to a day of clock skew counts as 0 days", () => {
  expect(freshness(FETCHED, daysLater(-1))).toEqual({ state: "fresh", ageDays: 0 });
});

test("R7-M3: a fetch time more than a day in the future is invalid, and the UI treats it as expired", () => {
  expect(() => freshness(FETCHED, daysLater(-3))).toThrow(CatalogueError);
  expect(() => freshness("2099-01-01T00:00:00Z", daysLater(0))).toThrow(CatalogueError);
  expect(freshnessOrExpired("2099-01-01T00:00:00Z", daysLater(0))).toEqual({ state: "expired", ageDays: null });
  expect(freshnessOrExpired("not a date", daysLater(0)).state).toBe("expired");
  expect(freshnessOrExpired(FETCHED, daysLater(50))).toEqual({ state: "stale", ageDays: 50 });
});

test.each(["2026-10-04", "2026-10-04T15:17:13+05:30", "yesterday", "2026-13-40T99:00:00Z"])("bad timestamp %j throws CatalogueError", (value) => {
  expect(() => freshness(value, daysLater(1))).toThrow(CatalogueError);
});

test("percentages are dropped only when expired", () => {
  expect([showsSavingPercent("fresh"), showsSavingPercent("stale"), showsSavingPercent("expired")]).toEqual([true, true, false]);
});

test("dataVersion reads the catalogue meta", () => {
  expect(dataVersion({ snapshot: "20261004T151713Z", fetched_at_utc: FETCHED, products: [] })).toEqual({ snapshotId: "20261004T151713Z", fetchedAtUtc: FETCHED });
});

test.each([null, "x", {}, { snapshot: "latest", fetched_at_utc: FETCHED }, { snapshot: "20261004T151713Z" }, { snapshot: "20261004T151713Z", fetched_at_utc: "soon" }])("dataVersion(%j) throws CatalogueError", (meta) => {
  expect(() => dataVersion(meta)).toThrow(CatalogueError);
});
