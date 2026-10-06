/**
 * @file Rate limit tests (memory adapter with a fixed clock; Upstash fail-closed).
 */
import type { Redis } from "@upstash/redis";
import { expect, test } from "vitest";
import { GuardUnavailableError } from "../errors";
import { MemoryRateLimiter, PER_DAY, PER_MINUTE, UpstashRateLimiter } from "../rate-limit";

const T0 = Date.UTC(2026, 9, 4, 6, 0, 0);

test("sixth request in a minute is refused with a retry-after", async () => {
  let now = T0;
  const limiter = new MemoryRateLimiter(() => now);
  for (let i = 0; i < PER_MINUTE; i += 1) {
    expect((await limiter.check("k")).allowed).toBe(true);
    now += 1000;
  }
  const refused = await limiter.check("k");
  expect(refused.allowed).toBe(false);
  expect(refused.retryAfterSeconds).toBeGreaterThan(0);
  expect(refused.retryAfterSeconds).toBeLessThanOrEqual(60);
});

test("keys are independent", async () => {
  const limiter = new MemoryRateLimiter(() => T0);
  for (let i = 0; i < PER_MINUTE; i += 1) {
    await limiter.check("a");
  }
  expect((await limiter.check("a")).allowed).toBe(false);
  expect((await limiter.check("b")).allowed).toBe(true);
});

test("window slides: allowed again after a minute", async () => {
  let now = T0;
  const limiter = new MemoryRateLimiter(() => now);
  for (let i = 0; i < PER_MINUTE; i += 1) {
    await limiter.check("k");
  }
  now += 60_001;
  expect((await limiter.check("k")).allowed).toBe(true);
});

test("daily cap of 30 applies across minutes", async () => {
  let now = T0;
  const limiter = new MemoryRateLimiter(() => now);
  for (let i = 0; i < PER_DAY; i += 1) {
    expect((await limiter.check("k")).allowed).toBe(true);
    now += 61_000;
  }
  const refused = await limiter.check("k");
  expect(refused.allowed).toBe(false);
  expect(refused.retryAfterSeconds).toBeGreaterThan(60);
});

test("Upstash limiter fails closed when Redis errors", async () => {
  const broken = new Proxy({}, { get: (_target, prop) => (prop === "then" || prop === "addTelemetry" ? undefined : () => Promise.reject(new TypeError("redis down"))) }) as unknown as Redis;
  await expect(new UpstashRateLimiter(broken).check("k")).rejects.toBeInstanceOf(GuardUnavailableError);
});
