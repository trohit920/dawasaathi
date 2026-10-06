/**
 * @file Budget guard tests: cap, concurrency, reconcile, IST day rollover, Upstash.
 */
import type { Redis } from "@upstash/redis";
import { expect, test } from "vitest";
import { GuardUnavailableError } from "../errors";
import { MemoryBudgetGuard, parseBudget, toMicros, UpstashBudgetGuard } from "../budget";
import { istDate } from "../ist";

const T0 = Date.UTC(2026, 9, 4, 6, 0, 0);

test("cap 0.01 USD, estimate 0.004: third reservation refused", async () => {
  const guard = new MemoryBudgetGuard(0.01, () => T0);
  expect(await guard.reserve(0.004)).not.toBeNull();
  expect(await guard.reserve(0.004)).not.toBeNull();
  expect(await guard.reserve(0.004)).toBeNull();
});

test("concurrent reservations never exceed the cap", async () => {
  const guard = new MemoryBudgetGuard(0.05, () => T0);
  const results = await Promise.all(Array.from({ length: 100 }, () => guard.reserve(0.003)));
  const granted = results.filter((r) => r !== null).length;
  expect(granted).toBe(16);
  expect(guard.spentMicros(istDate(T0))).toBeLessThanOrEqual(toMicros(0.05));
});

test("reconcile releases unused reservation", async () => {
  const guard = new MemoryBudgetGuard(0.01, () => T0);
  const first = await guard.reserve(0.008);
  expect(first).not.toBeNull();
  if (first !== null) {
    await guard.reconcile(first, 0.001);
  }
  expect(guard.spentMicros(istDate(T0))).toBe(1000);
  expect(await guard.reserve(0.008)).not.toBeNull();
});

test("budget resets on the next IST day (18:30 UTC boundary)", async () => {
  let now = Date.UTC(2026, 9, 4, 18, 29, 0);
  const guard = new MemoryBudgetGuard(0.004, () => now);
  expect(await guard.reserve(0.004)).not.toBeNull();
  expect(await guard.reserve(0.004)).toBeNull();
  now = Date.UTC(2026, 9, 4, 18, 31, 0);
  expect(await guard.reserve(0.004)).not.toBeNull();
});

test.each([
  [undefined, 1],
  ["", 1],
  ["abc", 1],
  ["-1", 1],
  ["2.5", 2.5],
  ["0", 0],
])("parseBudget(%j) = %d", (raw, expected) => {
  expect(parseBudget(raw)).toBe(expected);
});

/** In-memory stand-in for the two Redis commands the budget guard uses. */
function fakeRedis(): Redis {
  const store = new Map<string, number>();
  return {
    incrby: (key: string, by: number) => {
      const next = (store.get(key) ?? 0) + by;
      store.set(key, next);
      return Promise.resolve(next);
    },
    expire: () => Promise.resolve(1),
  } as unknown as Redis;
}

test("Upstash guard refuses over the cap and rolls back", async () => {
  const guard = new UpstashBudgetGuard(fakeRedis(), 0.01);
  expect(await guard.reserve(0.004)).not.toBeNull();
  expect(await guard.reserve(0.004)).not.toBeNull();
  expect(await guard.reserve(0.004)).toBeNull();
  expect(await guard.reserve(0.002)).not.toBeNull();
});

test("Upstash guard fails closed", async () => {
  const broken = { incrby: () => Promise.reject(new TypeError("down")), expire: () => Promise.resolve(1) } as unknown as Redis;
  await expect(new UpstashBudgetGuard(broken, 1).reserve(0.01)).rejects.toBeInstanceOf(GuardUnavailableError);
});
