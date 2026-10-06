/**
 * @file Builds ReportDeps from the environment (I/O composition root for /api/report).
 * Upstash when both REST variables are set; otherwise memory outside production. In
 * production without Upstash reports are switched off (503), because a per-instance
 * memory store would lose them while telling the user they were received.
 */
import { Redis } from "@upstash/redis";
import { ipSourceFromEnv } from "../guard/client-key";
import { MemoryRateLimiter, UpstashRateLimiter } from "../guard/rate-limit";
import { localDemoAllows, localDemoState } from "../config/local-demo";
import { createLogger } from "../observe/logger";
import { REPORT_IP_LIMITS, REPORT_LIMITS, type ReportDeps } from "./handle-report";
import { FileReportStore, MemoryReportStore, type ReportStore, UpstashReportStore } from "./store";

type Env = Readonly<Record<string, string | undefined>>;

/**
 * Report store for an environment: Upstash when configured; none in production without
 * it; in development a local file (so the review CLI sees what the dev server got); in
 * tests memory.
 */
export function reportStoreFromEnv(env: Env): ReportStore | null {
  const url = env.UPSTASH_REDIS_REST_URL ?? "";
  const token = env.UPSTASH_REDIS_REST_TOKEN ?? "";
  if (url !== "" && token !== "") return new UpstashReportStore(new Redis({ url, token, enableTelemetry: false }));
  if (env.NODE_ENV === "production") return null;
  return env.NODE_ENV === "test" ? new MemoryReportStore() : new FileReportStore(env.REPORTS_FILE ?? undefined);
}

/** Build dependencies from an environment map. */
export function buildReportDeps(env: Env): ReportDeps {
  const url = env.UPSTASH_REDIS_REST_URL ?? "";
  const token = env.UPSTASH_REDIS_REST_TOKEN ?? "";
  const redis = url !== "" && token !== "" ? new Redis({ url, token, enableTelemetry: false }) : null;
  const production = env.NODE_ENV === "production";
  const logger = createLogger({ component: "api-report" });
  const demo = localDemoState(env);
  if (demo === "refused") logger.error({ event: "local_demo.refused" }, "LOCAL_DEMO is ignored on Vercel or CI");
  if (redis === null && production && demo !== "on") {
    logger.error({ event: "report.disabled" }, "reports disabled: production needs Upstash to keep reports (fails closed)");
  }
  return {
    store: reportStoreFromEnv(env),
    ...(redis === null && production && demo === "on" ? { demoStore: { value: new MemoryReportStore(), allows: (r: Request) => localDemoAllows(env, r) } } : {}),
    rateLimiter: redis === null ? new MemoryRateLimiter(Date.now, REPORT_LIMITS) : new UpstashRateLimiter(redis, REPORT_LIMITS),
    ipRateLimiter: redis === null ? new MemoryRateLimiter(Date.now, REPORT_IP_LIMITS) : new UpstashRateLimiter(redis, REPORT_IP_LIMITS),
    logger,
    salt: env.RATE_LIMIT_SALT ?? "",
    ipSource: ipSourceFromEnv(env),
  };
}

let cached: ReportDeps | null = null;

/** Process-wide dependencies (lazy). */
export function reportDeps(): ReportDeps {
  cached ??= buildReportDeps(process.env);
  return cached;
}
