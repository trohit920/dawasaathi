/**
 * @file Per-client rate limits (sliding windows): scans default to 5 per minute and 30
 * per day; other endpoints pass their own limits and key prefix.
 * MemoryRateLimiter for development and tests; UpstashRateLimiter when
 * UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set. Keys are hashed client keys.
 */
import { Ratelimit } from "@upstash/ratelimit";
import type { Redis } from "@upstash/redis";
import { GuardUnavailableError } from "./errors";

/** Requests allowed per minute per client. */
export const PER_MINUTE = 5;
/** Requests allowed per day per client. */
export const PER_DAY = 30;
const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;
const MS_PER_SECOND = 1000;

/** Limits and key prefix for one limiter. */
export interface RateLimits {
  readonly perMinute: number;
  readonly perDay: number;
  readonly prefix: string;
}

/** Scan limits per client key (IP plus install id). */
export const SCAN_LIMITS: RateLimits = { perMinute: PER_MINUTE, perDay: PER_DAY, prefix: "rl" };

/** Looser per-IP ceiling for scans: one carrier IP can carry many phones (CGNAT). */
export const SCAN_IP_LIMITS: RateLimits = { perMinute: 60, perDay: 600, prefix: "rlip" };

/** Decision for one request. */
export interface RateDecision {
  readonly allowed: boolean;
  readonly retryAfterSeconds: number;
}

/** Rate limiter port. */
export interface RateLimiter {
  check(clientKey: string): Promise<RateDecision>;
}

/** In-memory sliding-window limiter (single process). */
export class MemoryRateLimiter implements RateLimiter {
  private readonly hits = new Map<string, number[]>();

  /**
   * Create a limiter.
   * @param now - Clock in epoch ms (default Date.now), injectable for tests.
   * @param limits - Limits (default SCAN_LIMITS).
   */
  public constructor(private readonly now: () => number = Date.now, private readonly limits: RateLimits = SCAN_LIMITS) {}

  /** Record and evaluate one request. */
  public check(clientKey: string): Promise<RateDecision> {
    const t = this.now();
    const recent = (this.hits.get(clientKey) ?? []).filter((h) => t - h < DAY_MS);
    const lastMinute = recent.filter((h) => t - h < MINUTE_MS);
    if (lastMinute.length >= this.limits.perMinute || recent.length >= this.limits.perDay) {
      this.hits.set(clientKey, recent);
      const oldest = lastMinute.length >= this.limits.perMinute ? (lastMinute[0] ?? t) + MINUTE_MS : (recent[0] ?? t) + DAY_MS;
      return Promise.resolve({ allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((oldest - t) / MS_PER_SECOND)) });
    }
    this.hits.set(clientKey, [...recent, t]);
    return Promise.resolve({ allowed: true, retryAfterSeconds: 0 });
  }
}

/** Upstash sliding-window limiter; fails closed when Redis errors. */
export class UpstashRateLimiter implements RateLimiter {
  private readonly minute: Ratelimit;
  private readonly day: Ratelimit;

  /**
   * Create a limiter over a Redis client.
   * @param redis - Upstash Redis client.
   * @param limits - Limits and key prefix (default SCAN_LIMITS).
   */
  public constructor(redis: Redis, limits: RateLimits = SCAN_LIMITS) {
    // timeout 0: the library default (5 s) resolves success:true on timeout, i.e. fails open.
    const common = { redis, timeout: 0, analytics: false, ephemeralCache: false as const };
    this.minute = new Ratelimit({ ...common, limiter: Ratelimit.slidingWindow(limits.perMinute, "1 m"), prefix: `${limits.prefix}:min` });
    this.day = new Ratelimit({ ...common, limiter: Ratelimit.slidingWindow(limits.perDay, "1 d"), prefix: `${limits.prefix}:day` });
  }

  /** Evaluate both windows. */
  public async check(clientKey: string): Promise<RateDecision> {
    try {
      const minute = await this.minute.limit(clientKey);
      const day = minute.success ? await this.day.limit(clientKey) : minute;
      if (minute.success && day.success) {
        return { allowed: true, retryAfterSeconds: 0 };
      }
      const reset = minute.success ? day.reset : minute.reset;
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((reset - Date.now()) / MS_PER_SECOND)) };
    } catch (error) {
      throw new GuardUnavailableError("RATE_LIMIT_UNAVAILABLE", "rate limit store unreachable", { cause: error });
    }
  }
}
