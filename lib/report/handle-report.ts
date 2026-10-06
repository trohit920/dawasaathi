/**
 * @file POST /api/report handler logic with injected dependencies (route.ts is a thin
 * adapter). Order: per-install rate limit, small JSON body, strict schema with the note
 * scrubbed, then store. Replies carry only a code: 202 REPORT_RECEIVED, 400
 * INVALID_REPORT, 429 RATE_LIMITED, 503 REPORTS_UNAVAILABLE. The log line holds the
 * report kind and reason, never the note.
 */
import type { Logger } from "pino";
import { type DemoOnly, pick } from "../config/local-demo-adapter";
import { readJsonBody } from "../guard/body";
import { clientIp, clientKey, installIdOf, type IpSource } from "../guard/client-key";
import { GuardUnavailableError } from "../guard/errors";
import type { RateLimiter, RateLimits } from "../guard/rate-limit";
import { parseReport } from "./schema";
import { type ReportStore, ReportStoreError } from "./store";

/** Report limits per client (IP plus install id). */
export const REPORT_LIMITS: RateLimits = { perMinute: 3, perDay: 20, prefix: "rlrep" };
/** Per-IP ceiling (install ids can be rotated): also the cap of stored reports per IP hash per day. */
export const REPORT_IP_LIMITS: RateLimits = { perMinute: 10, perDay: 50, prefix: "rlrepip" };
/** Largest JSON body accepted, in bytes (the note is at most 500 characters). */
export const MAX_REPORT_BYTES = 4096;
const STATUS = { accepted: 202, invalid: 400, tooMany: 429, unavailable: 503 } as const;

/** Everything the handler needs; store null means reports are switched off. */
export interface ReportDeps {
  readonly store: ReportStore | null;
  /** Memory store released only in local demo mode for local requests. */
  readonly demoStore?: DemoOnly<ReportStore>;
  readonly rateLimiter: RateLimiter;
  /** Per-IP ceiling checked after the per-install limit (absent: not applied). */
  readonly ipRateLimiter?: RateLimiter;
  readonly logger: Logger;
  readonly salt: string;
  readonly ipSource?: IpSource;
  readonly now?: () => number;
}

/** JSON reply with only a code. */
function reply(status: number, code: string, headers: Record<string, string> = {}): Response {
  return Response.json({ code }, { status, headers: { "cache-control": "no-store", ...headers } });
}

/** Validate, then store one report. */
async function accept(request: Request, deps: ReportDeps & { readonly store: ReportStore }, nowMs: number): Promise<Response> {
  const body = await readJsonBody(request, MAX_REPORT_BYTES);
  const report = body.ok ? parseReport(body.value) : null;
  if (report === null) return reply(STATUS.invalid, "INVALID_REPORT");
  await deps.store.save({ ...report, receivedAtUtc: new Date(nowMs).toISOString() });
  deps.logger.info({ event: "report.received", resultKind: report.resultKind, reason: report.reason, drugCodes: report.drugCodes.length, hasNote: report.note !== undefined, source: report.source, dataVersion: report.dataVersion }, "report received");
  return reply(STATUS.accepted, "REPORT_RECEIVED");
}

/** Handle one report request. */
export async function handleReport(request: Request, deps: ReportDeps): Promise<Response> {
  const nowMs = (deps.now ?? Date.now)();
  try {
    const ip = clientIp(request.headers, deps.ipSource);
    const perInstall = await deps.rateLimiter.check(clientKey(ip, deps.salt, nowMs, installIdOf(request.headers)));
    const decision = !perInstall.allowed || deps.ipRateLimiter === undefined ? perInstall : await deps.ipRateLimiter.check(clientKey(ip, deps.salt, nowMs));
    if (!decision.allowed) {
      await request.body?.cancel();
      return reply(STATUS.tooMany, "RATE_LIMITED", { "retry-after": String(decision.retryAfterSeconds) });
    }
    const store = pick(deps.store, deps.demoStore, request);
    if (store === null) {
      await request.body?.cancel();
      return reply(STATUS.unavailable, "REPORTS_UNAVAILABLE");
    }
    return await accept(request, { ...deps, store }, nowMs);
  } catch (error) {
    if (error instanceof ReportStoreError || error instanceof GuardUnavailableError) {
      deps.logger.error({ event: "report.unavailable", code: error.code }, "report store or guard unavailable");
      return reply(STATUS.unavailable, "REPORTS_UNAVAILABLE");
    }
    throw error;
  }
}
