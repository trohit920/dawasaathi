/**
 * @file c4: reservation tuned from measured scan cost (pure tally logic and the memory store).
 */
import { expect, test } from "vitest";
import { MemoryCostStats, MIN_RESERVE_USD, MIN_SAMPLES, RESERVE_MULTIPLIER, tunedReservationUsd } from "../cost-stats";

const WORST = 0.018;

test.each([
  ["no tally", null, WORST],
  ["too few samples", { scans: MIN_SAMPLES - 1, micros: 4000 * (MIN_SAMPLES - 1) }, WORST],
  ["measured mean 0.004 USD", { scans: MIN_SAMPLES, micros: 4000 * MIN_SAMPLES }, 0.004 * RESERVE_MULTIPLIER],
  ["mean above the ceiling", { scans: 50, micros: 50 * 10_000 }, WORST],
  ["tiny mean is floored", { scans: 100, micros: 100 }, MIN_RESERVE_USD],
] as const)("%s", (_label, tally, expected) => {
  expect(tunedReservationUsd(WORST, tally)).toBeCloseTo(expected, 9);
});

test("memory stats count today and yesterday (IST), not older days", async () => {
  let now = Date.parse("2026-10-03T06:00:00Z");
  const stats = new MemoryCostStats(() => now);
  await stats.record(0.01);
  now = Date.parse("2026-10-04T06:00:00Z");
  await stats.record(0.004);
  now = Date.parse("2026-10-05T06:00:00Z");
  await stats.record(0.002);
  expect(await stats.tally()).toEqual({ scans: 2, micros: 6000 });
});
