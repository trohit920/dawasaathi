/**
 * @file Builds ScanDeps from the environment (I/O composition root for /api/scan).
 * Upstash is used when both REST variables are set; Langfuse when both keys are set;
 * otherwise in-memory guards and a no-op trace sink. Built once per server process.
 * Fails closed: in production without Upstash, or with a model that has no pricing,
 * photo reading is disabled (the scan screen offers the demo gallery). SCAN_DISABLED=1
 * is the kill switch: photo reading off at once, everything else keeps working.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Redis } from "@upstash/redis";
import { createAnthropicModel, DEFAULT_MODEL } from "../extract/anthropic-client";
import { pricingFor } from "../extract/cost";
import type { KnownStrengths } from "../extract/extract";
import { knownStrengths } from "../extract/known-strengths";
import { CatalogueError } from "../match/errors";
import { loadCatalogue } from "../match/serialise";
import { localDemoAllows, localDemoState } from "../config/local-demo";
import { ConfigError } from "../extract/errors";
import { MemoryBudgetGuard, parseBudget, UpstashBudgetGuard } from "../guard/budget";
import { MemoryCostStats, UpstashCostStats } from "../guard/cost-stats";
import { StaticKillSwitch, UpstashKillSwitch } from "../guard/kill-switch";
import { ipSourceFromEnv } from "../guard/client-key";
import { MemoryRateLimiter, SCAN_IP_LIMITS, UpstashRateLimiter } from "../guard/rate-limit";
import { LangfuseSink, langfuseConfigured } from "../observe/langfuse-sink";
import { createLogger } from "../observe/logger";
import { NoopSink, redactingSink } from "../observe/trace";
import type { ScanDeps } from "./handle-scan";

type Env = Readonly<Record<string, string | undefined>>;

/** Known catalogue strengths for hints, read once; absent when the catalogue is missing. */
function catalogueStrengths(path: string, logger: ReturnType<typeof createLogger>): { known?: KnownStrengths } {
  if (!existsSync(path)) return {};
  try {
    return { known: knownStrengths(loadCatalogue(JSON.parse(readFileSync(path, "utf8")) as unknown).index) };
  } catch (error) {
    if (!(error instanceof CatalogueError) && !(error instanceof SyntaxError)) throw error;
    logger.warn({ path }, "catalogue unreadable: strength hints disabled");
    return {};
  }
}

/** True when the SCAN_DISABLED kill switch is on ("1" or "true"). */
export function scanKillSwitch(env: Env): boolean {
  return ["1", "true"].includes((env.SCAN_DISABLED ?? "").trim().toLowerCase());
}

/** The extraction model, or null when reading must stay off (no key, unsafe budget store, unpriced model). */
function modelFromEnv(env: Env, budgetNotShared: boolean, logger: ReturnType<typeof createLogger>): ScanDeps["model"] {
  const apiKey = env.ANTHROPIC_API_KEY ?? "";
  if (scanKillSwitch(env)) {
    logger.warn({ event: "scan.kill_switch" }, "photo reading disabled by SCAN_DISABLED");
    return null;
  }
  if (apiKey === "") return null;
  if (budgetNotShared) {
    logger.error({}, "photo reading disabled: production needs Upstash so the daily budget is shared (fails closed)");
    return null;
  }
  const modelId = env.EXTRACTION_MODEL !== undefined && env.EXTRACTION_MODEL !== "" ? env.EXTRACTION_MODEL : DEFAULT_MODEL;
  if (pricingFor(modelId) === null) {
    logger.error({ modelId }, "photo reading disabled: EXTRACTION_MODEL has no entry in lib/extract/prices.json");
    return null;
  }
  return createAnthropicModel({ apiKey, model: modelId });
}

/** Build dependencies from an environment map. */
export function buildScanDeps(env: Env): ScanDeps {
  const production = env.NODE_ENV === "production";
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  const redis = url !== undefined && url !== "" && token !== undefined && token !== "" ? new Redis({ url, token, enableTelemetry: false }) : null;
  const salt = env.RATE_LIMIT_SALT ?? "";
  if (production && redis !== null && salt === "") {
    throw new ConfigError("RATE_LIMIT_SALT_MISSING", "RATE_LIMIT_SALT is required when Upstash is configured in production");
  }
  const cap = parseBudget(env.DAILY_BUDGET_USD);
  const logger = createLogger({ component: "api-scan" });
  const demo = localDemoState(env);
  if (demo === "refused") logger.error({ event: "local_demo.refused" }, "LOCAL_DEMO is ignored on Vercel or CI");
  const budgetNotShared = production && redis === null;
  // Local demo: the memory budget is acceptable on the owner's machine, for local requests only.
  const demoActive = budgetNotShared && demo === "on";
  const demoModel = demoActive ? modelFromEnv(env, false, logger) : null;
  return {
    model: demoActive ? null : modelFromEnv(env, budgetNotShared, logger),
    ...(demoModel === null ? {} : { demoModel: { value: demoModel, allows: (r: Request) => localDemoAllows(env, r) } }),
    rateLimiter: redis === null ? new MemoryRateLimiter() : new UpstashRateLimiter(redis),
    ipRateLimiter: redis === null ? new MemoryRateLimiter(Date.now, SCAN_IP_LIMITS) : new UpstashRateLimiter(redis, SCAN_IP_LIMITS),
    budget: redis === null ? new MemoryBudgetGuard(cap) : new UpstashBudgetGuard(redis, cap),
    costStats: redis === null ? new MemoryCostStats() : new UpstashCostStats(redis),
    killSwitch: redis === null ? new StaticKillSwitch(false) : new UpstashKillSwitch(redis),
    trace: redactingSink(langfuseConfigured(env) ? new LangfuseSink() : new NoopSink()),
    logger,
    salt,
    ipSource: ipSourceFromEnv(env),
    ...catalogueStrengths(env.CATALOGUE_PATH ?? join(process.cwd(), "public", "data", "catalogue.json"), logger),
  };
}

let cached: ScanDeps | null = null;

/** Process-wide dependencies (lazy). */
export function scanDeps(): ScanDeps {
  cached ??= buildScanDeps(process.env);
  return cached;
}
