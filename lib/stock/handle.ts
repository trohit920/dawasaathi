/**
 * @file POST /api/stock-report and GET /api/stock handler logic with injected
 * dependencies (routes are thin adapters). A report is accepted only for a store and drug
 * in the current data, once per reporter per pair per IST day, within per-install and
 * per-IP limits. The reporter is reduced to a salted daily key used only for that rule.
 */
import type { Logger } from "pino";
import { type DemoOnly, pick } from "../config/local-demo-adapter";
import { readJsonBody } from "../guard/body";
import { clientIp, clientKey, installIdOf, type IpSource } from "../guard/client-key";
import { GuardUnavailableError } from "../guard/errors";
import { istDate } from "../guard/ist";
import type { RateLimiter, RateLimits } from "../guard/rate-limit";
import type { OfficialStockSource } from "./official";
import { parseStockQuery, stockReportSchema } from "./schema";
import { type StockReportStore, StockStoreError } from "./store";
import { summarise, type StockSummary } from "./summary";

/** Reports per install per day (perMinute equals perDay: the day limit is what matters). */
export const STOCK_INSTALL_LIMITS: RateLimits = { perMinute: 10, perDay: 10, prefix: "rlstock" };
/** Reports per IP per day (many phones can share one carrier IP). */
export const STOCK_IP_LIMITS: RateLimits = { perMinute: 100, perDay: 100, prefix: "rlstockip" };
/** Largest report body (bytes). */
export const MAX_STOCK_REPORT_BYTES = 1024;
/** Cache lifetime of GET /api/stock (seconds). */
export const STOCK_CACHE_SECONDS = 300;
const STATUS = { ok: 200, accepted: 202, invalid: 400, conflict: 409, tooMany: 429, unavailable: 503 } as const;

/** Known store and drug codes of the current data. */
export interface CurrentData {
  hasStore(code: string): boolean;
  hasDrug(code: number): boolean;
}

/** Everything the handlers need; store null means community reports are off (production without Upstash). */
export interface StockDeps {
  readonly store: StockReportStore | null;
  /** Memory store released only in local demo mode for local requests. */
  readonly demoStore?: DemoOnly<StockReportStore>;
  readonly official: OfficialStockSource;
  readonly data: CurrentData;
  readonly rateLimiter: RateLimiter;
  readonly ipRateLimiter: RateLimiter;
  readonly logger: Logger;
  readonly salt: string;
  readonly ipSource?: IpSource;
  readonly now?: () => number;
}

/** Code-only JSON reply. */
function reply(status: number, code: string, headers: Record<string, string> = {}): Response {
  return Response.json({ code }, { status, headers: { "cache-control": "no-store", ...headers } });
}

/** Per-install limit, then the per-IP ceiling; also returns the reporter's daily key. */
async function limits(request: Request, deps: StockDeps, nowMs: number): Promise<{ allowed: boolean; retryAfterSeconds: number; reporter: string }> {
  const ip = clientIp(request.headers, deps.ipSource);
  const reporter = clientKey(ip, deps.salt, nowMs, installIdOf(request.headers));
  const perInstall = await deps.rateLimiter.check(reporter);
  const decision = perInstall.allowed ? await deps.ipRateLimiter.check(clientKey(ip, deps.salt, nowMs)) : perInstall;
  return { ...decision, reporter };
}

/** Handle one community stock report. */
export async function handleStockReport(request: Request, deps: StockDeps): Promise<Response> {
  const nowMs = (deps.now ?? Date.now)();
  try {
    const store = pick(deps.store, deps.demoStore, request);
    if (store === null) {
      await request.body?.cancel();
      return reply(STATUS.unavailable, "STOCK_REPORTS_UNAVAILABLE");
    }
    const decision = await limits(request, deps, nowMs);
    if (!decision.allowed) {
      await request.body?.cancel();
      return reply(STATUS.tooMany, "RATE_LIMITED", { "retry-after": String(decision.retryAfterSeconds) });
    }
    const body = await readJsonBody(request, MAX_STOCK_REPORT_BYTES);
    const parsed = body.ok ? stockReportSchema.safeParse(body.value) : null;
    if (parsed?.success !== true || !deps.data.hasStore(parsed.data.storeCode) || !deps.data.hasDrug(parsed.data.drugCode)) return reply(STATUS.invalid, "INVALID_STOCK_REPORT");
    const { storeCode, drugCode, found } = parsed.data;
    const result = await store.add(storeCode, drugCode, `${decision.reporter}:${istDate(nowMs)}`, { found, atMs: nowMs });
    if (result === "duplicate") return reply(STATUS.conflict, "ALREADY_REPORTED_TODAY");
    deps.logger.info({ event: "stock.report", found }, "stock report received");
    return reply(STATUS.accepted, "STOCK_REPORT_RECEIVED");
  } catch (error) {
    if (error instanceof StockStoreError || error instanceof GuardUnavailableError) {
      deps.logger.error({ event: "stock.unavailable", code: error.code }, "stock store or guard unavailable");
      return reply(STATUS.unavailable, "STOCK_REPORTS_UNAVAILABLE");
    }
    throw error;
  }
}

/** Handle GET /api/stock: one summary per (store, drug), official first. */
export async function handleStockQuery(request: Request, deps: StockDeps): Promise<Response> {
  const query = parseStockQuery(new URL(request.url).searchParams);
  if (query === null) return reply(STATUS.invalid, "INVALID_STOCK_QUERY");
  const nowMs = (deps.now ?? Date.now)();
  const store = pick(deps.store, deps.demoStore, request);
  const official = await deps.official.lookup(query.storeCodes, query.drugCodes);
  const summaries: StockSummary[] = [];
  for (const storeCode of query.storeCodes) {
    for (const drugCode of query.drugCodes) {
      const entries = store === null ? [] : await store.entries(storeCode, drugCode, nowMs).catch(() => []);
      summaries.push(summarise(storeCode, drugCode, entries, official.find((o) => o.storeCode === storeCode && o.drugCode === drugCode) ?? null, nowMs));
    }
  }
  return Response.json(summaries, { status: STATUS.ok, headers: { "cache-control": `public, max-age=${String(STOCK_CACHE_SECONDS)}` } });
}
