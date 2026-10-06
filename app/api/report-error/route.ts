/**
 * @file POST /api/report-error: thin adapter over the client error beacon handler
 * (non-personal fields only; logged at error level for alerting; nothing stored).
 */
import { Redis } from "@upstash/redis";
import { ipSourceFromEnv } from "@/lib/guard/client-key";
import { MemoryRateLimiter, UpstashRateLimiter } from "@/lib/guard/rate-limit";
import { type ClientErrorDeps, ERROR_BEACON_IP_LIMITS, ERROR_BEACON_LIMITS, handleClientError } from "@/lib/observe/client-error";
import { createLogger } from "@/lib/observe/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let deps: ClientErrorDeps | null = null;

/** Process-wide dependencies (lazy). */
function beaconDeps(): ClientErrorDeps {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? "";
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? "";
  const redis = url !== "" && token !== "" ? new Redis({ url, token, enableTelemetry: false }) : null;
  deps ??= {
    rateLimiter: redis === null ? new MemoryRateLimiter(Date.now, ERROR_BEACON_LIMITS) : new UpstashRateLimiter(redis, ERROR_BEACON_LIMITS),
    ipRateLimiter: redis === null ? new MemoryRateLimiter(Date.now, ERROR_BEACON_IP_LIMITS) : new UpstashRateLimiter(redis, ERROR_BEACON_IP_LIMITS),
    logger: createLogger({ component: "client-error" }),
    salt: process.env.RATE_LIMIT_SALT ?? "",
    ipSource: ipSourceFromEnv(process.env),
  };
  return deps;
}

/** Accept one beacon. */
export async function POST(request: Request): Promise<Response> {
  return handleClientError(request, beaconDeps());
}
