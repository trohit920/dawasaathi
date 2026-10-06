/**
 * @file Builds StockDeps from the environment (I/O composition root). Upstash when its
 * REST variables are set; memory outside production; none in production without Upstash
 * (reports 503, GET returns official data only). Current store and drug codes are read
 * once from public/data.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Redis } from "@upstash/redis";
import { ipSourceFromEnv } from "../guard/client-key";
import { MemoryRateLimiter, UpstashRateLimiter } from "../guard/rate-limit";
import { localDemoAllows, localDemoState } from "../config/local-demo";
import { createLogger } from "../observe/logger";
import { type CurrentData, STOCK_INSTALL_LIMITS, STOCK_IP_LIMITS, type StockDeps } from "./handle";
import { officialStockFromEnv } from "./official";
import { MemoryStockStore, UpstashStockStore } from "./store";

type Env = Readonly<Record<string, string | undefined>>;

/** Parse a JSON file, or null. */
function readJson(path: string): unknown {
  try {
    return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as unknown) : null;
  } catch {
    return null;
  }
}

/** Store codes (ranked and unranked) and catalogue drug codes from a data directory. */
export function currentDataFrom(dataDir: string): CurrentData {
  const stores = new Set<string>();
  const statesDir = join(dataDir, "kendras", "states");
  for (const name of existsSync(statesDir) ? readdirSync(statesDir) : []) {
    for (const d of (readJson(join(statesDir, name)) as { code: string }[] | null) ?? []) stores.add(d.code);
  }
  for (const list of Object.values((readJson(join(dataDir, "kendras", "unverified.json")) as Record<string, { code: string }[]> | null) ?? {})) for (const d of list) stores.add(d.code);
  const drugs = new Set(((readJson(join(dataDir, "catalogue.json")) as { products?: { drugCode: number }[] } | null)?.products ?? []).map((p) => p.drugCode));
  return { hasStore: (c) => stores.has(c), hasDrug: (c) => drugs.has(c) };
}

/** Build dependencies. */
export function buildStockDeps(env: Env, dataDir: string = join(process.cwd(), "public", "data")): StockDeps {
  const url = env.UPSTASH_REDIS_REST_URL ?? "";
  const token = env.UPSTASH_REDIS_REST_TOKEN ?? "";
  const redis = url !== "" && token !== "" ? new Redis({ url, token, enableTelemetry: false }) : null;
  const production = env.NODE_ENV === "production";
  const demo = localDemoState(env);
  const logger = createLogger({ component: "api-stock" });
  if (demo === "refused") logger.error({ event: "local_demo.refused" }, "LOCAL_DEMO is ignored on Vercel or CI");
  return {
    store: redis !== null ? new UpstashStockStore(redis) : production ? null : new MemoryStockStore(),
    ...(redis === null && production && demo === "on" ? { demoStore: { value: new MemoryStockStore(), allows: (r: Request) => localDemoAllows(env, r) } } : {}),
    official: officialStockFromEnv(env),
    data: currentDataFrom(dataDir),
    rateLimiter: redis === null ? new MemoryRateLimiter(Date.now, STOCK_INSTALL_LIMITS) : new UpstashRateLimiter(redis, STOCK_INSTALL_LIMITS),
    ipRateLimiter: redis === null ? new MemoryRateLimiter(Date.now, STOCK_IP_LIMITS) : new UpstashRateLimiter(redis, STOCK_IP_LIMITS),
    logger,
    salt: env.RATE_LIMIT_SALT ?? "",
    ipSource: ipSourceFromEnv(env),
  };
}

let cached: StockDeps | null = null;

/** Process-wide dependencies (lazy). */
export function stockDeps(): StockDeps {
  cached ??= buildStockDeps(process.env);
  return cached;
}
