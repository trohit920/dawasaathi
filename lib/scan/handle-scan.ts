/**
 * @file POST /api/scan handler logic with injected dependencies (route.ts is a thin
 * adapter). Order: rate limit (before any body is read, so rejected uploads count),
 * consent, streamed size cap, type, key present, budget reserve, extract, reconcile.
 * Error bodies carry only a code and a messageKey.
 */
import type { Logger } from "pino";
import { type ExtractionModel, type ImageInput } from "../extract/anthropic-client";
import { actualCostUsd, estimateMaxCostUsd, pricingFor } from "../extract/cost";
import { ExtractionError, GuardUnavailableError } from "../extract/errors";
import { extract, type KnownStrengths } from "../extract/extract";
import { PROMPT_VERSION } from "../extract/prompt";
import { type DemoOnly, pick } from "../config/local-demo-adapter";
import type { BudgetGuard } from "../guard/budget";
import { type CostStats, tunedReservationUsd } from "../guard/cost-stats";
import type { KillSwitch } from "../guard/kill-switch";
import { clientIp, clientKey, installIdOf, type IpSource } from "../guard/client-key";
import { checkImage, hasConsent, MAX_IMAGE_BYTES } from "../guard/image-check";
import { readCappedBody } from "../guard/body";
import type { RateLimiter } from "../guard/rate-limit";
import type { TraceSink } from "../observe/trace";

/** Everything the handler needs. */
export interface ScanDeps {
  readonly model: ExtractionModel | null;
  /** Model released only in local demo mode for local requests (production without Upstash). */
  readonly demoModel?: DemoOnly<ExtractionModel>;
  readonly rateLimiter: RateLimiter;
  /** Per-IP ceiling checked after the per-install limit (absent: not applied). */
  readonly ipRateLimiter?: RateLimiter;
  readonly budget: BudgetGuard;
  /** Instant runtime kill switch (absent: only the SCAN_DISABLED env flag applies). */
  readonly killSwitch?: KillSwitch;
  /** Measured cost per scan; tunes the reservation (absent: always the worst case). */
  readonly costStats?: CostStats;
  readonly trace: TraceSink;
  readonly logger: Logger;
  readonly salt: string;
  readonly ipSource?: IpSource;
  readonly now?: () => number;
  /** Catalogue strengths for the "please check" strength hint (absent: no strength hints). */
  readonly known?: KnownStrengths;
}

/** Allowance for multipart framing on top of the image size limit. */
const MULTIPART_OVERHEAD_BYTES = 65_536;
const STATUS = { ok: 200, badRequest: 400, tooLarge: 413, unsupported: 415, tooMany: 429, unavailable: 503, badGateway: 502 } as const;

/** JSON error response with only a code and a messageKey. */
function errorResponse(status: number, code: string, messageKey: string, headers: Record<string, string> = {}): Response {
  return Response.json({ code, messageKey }, { status, headers: { "cache-control": "no-store", ...headers } });
}

/** Largest request body accepted, in bytes (image plus multipart framing). */
export const MAX_BODY_BYTES = MAX_IMAGE_BYTES + MULTIPART_OVERHEAD_BYTES;

/** Read the body with a byte cap (default MAX_BODY_BYTES); null as soon as the cap is exceeded. */
export function readCapped(body: ReadableStream<Uint8Array> | null, cap: number = MAX_BODY_BYTES): Promise<Uint8Array[] | null> {
  return readCappedBody(body, cap);
}

/** Read the uploaded image: Content-Length checked up front, then a streamed byte cap. */
async function readImage(request: Request): Promise<Uint8Array | Response> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  const chunks = declared > MAX_BODY_BYTES ? null : await readCapped(request.body);
  if (chunks === null) {
    return errorResponse(STATUS.tooLarge, "IMAGE_TOO_LARGE", "scan.error.tooLarge");
  }
  let form: FormData;
  try {
    form = await new Response(new Blob(chunks as BlobPart[]), { headers: { "content-type": request.headers.get("content-type") ?? "" } }).formData();
  } catch {
    return errorResponse(STATUS.badRequest, "BAD_REQUEST", "scan.error.badRequest");
  }
  const file = form.get("image");
  if (file === null || typeof file === "string") {
    return errorResponse(STATUS.badRequest, "IMAGE_MISSING", "scan.error.badRequest");
  }
  return new Uint8Array(await file.arrayBuffer());
}

/** Per-install limit, then the per-IP ceiling. */
async function rateDecision(request: Request, deps: ScanDeps): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const ip = clientIp(request.headers, deps.ipSource);
  const now = (deps.now ?? Date.now)();
  const perInstall = await deps.rateLimiter.check(clientKey(ip, deps.salt, now, installIdOf(request.headers)));
  if (!perInstall.allowed || deps.ipRateLimiter === undefined) return perInstall;
  return deps.ipRateLimiter.check(clientKey(ip, deps.salt, now));
}

/** Run consent, size, type and rate-limit checks; return the image or an error response. */
async function guarded(request: Request, deps: ScanDeps): Promise<ImageInput | Response> {
  const decision = await rateDecision(request, deps);
  if (!decision.allowed) {
    await request.body?.cancel();
    return errorResponse(STATUS.tooMany, "RATE_LIMITED", "scan.error.rateLimited", { "retry-after": String(decision.retryAfterSeconds) });
  }
  if (!hasConsent(request.headers)) {
    return errorResponse(STATUS.badRequest, "CONSENT_REQUIRED", "scan.error.consent");
  }
  const bytes = await readImage(request);
  if (bytes instanceof Response) {
    return bytes;
  }
  const check = checkImage(bytes);
  if (!check.ok) {
    const status = check.code === "IMAGE_TOO_LARGE" ? STATUS.tooLarge : STATUS.unsupported;
    return errorResponse(status, check.code, check.code === "IMAGE_TOO_LARGE" ? "scan.error.tooLarge" : "scan.error.unsupported");
  }
  return { base64: Buffer.from(bytes).toString("base64"), mediaType: check.mediaType };
}

/** Reservation tuned from measured cost; the worst case when unmeasured or the stats store fails. */
async function reservationUsd(worstCaseUsd: number, deps: ScanDeps): Promise<number> {
  if (deps.costStats === undefined) return worstCaseUsd;
  try {
    return tunedReservationUsd(worstCaseUsd, await deps.costStats.tally());
  } catch {
    deps.logger.warn({ event: "scan.cost_stats_unavailable" }, "cost stats unavailable: reserving the worst case");
    return worstCaseUsd;
  }
}

/** Count the actual cost; a stats failure is logged, never fatal (the budget already booked it). */
async function recordCost(costUsd: number, deps: ScanDeps): Promise<void> {
  try {
    await deps.costStats?.record(costUsd);
  } catch {
    deps.logger.warn({ event: "scan.cost_stats_unavailable" }, "cost stats unavailable: cost not counted");
  }
}

/** Reserve budget, extract, reconcile and trace one scan. */
async function runExtraction(image: ImageInput, model: ExtractionModel, deps: ScanDeps): Promise<Response> {
  const pricing = pricingFor(model.modelId);
  if (pricing === null) {
    return errorResponse(STATUS.unavailable, "EXTRACTION_UNAVAILABLE", "scan.unavailable.useDemo");
  }
  if ((await deps.killSwitch?.isOn()) === true) {
    deps.logger.warn({ event: "scan.kill_switch" }, "photo reading off: runtime kill switch");
    return errorResponse(STATUS.unavailable, "EXTRACTION_UNAVAILABLE", "scan.unavailable.useDemo");
  }
  const reservedUsd = await reservationUsd(estimateMaxCostUsd(pricing), deps);
  const reservation = await deps.budget.reserve(reservedUsd);
  if (reservation === null) {
    deps.logger.warn({ event: "scan.budget_exceeded", reservedUsd }, "daily budget reached");
    return errorResponse(STATUS.unavailable, "BUDGET_EXCEEDED", "scan.unavailable.useDemo");
  }
  const started = (deps.now ?? Date.now)();
  const outcome = await extract(model, image, deps.known);
  const costUsd = actualCostUsd(pricing, outcome.usage);
  await deps.budget.reconcile(reservation, costUsd);
  await recordCost(costUsd, deps);
  const usage = outcome.usage.reduce((a, u) => ({ inputTokens: a.inputTokens + u.inputTokens, outputTokens: a.outputTokens + u.outputTokens }), { inputTokens: 0, outputTokens: 0 });
  const latencyMs = (deps.now ?? Date.now)() - started;
  const output = outcome.status === "ok" ? outcome.extraction : { reason: outcome.reason };
  deps.trace.record({ name: "scan.extract", model: model.modelId, promptVersion: PROMPT_VERSION, input: { image }, output, usage, latencyMs, status: outcome.status });
  deps.logger.info({ event: "scan.extracted", status: outcome.status, attempts: outcome.usage.length, latencyMs, costUsd, reservedUsd, ...usage }, "scan extracted");
  if (outcome.status !== "ok") {
    return Response.json({ status: "unreadable", code: outcome.reason, messageKey: "scan.unreadable" }, { headers: { "cache-control": "no-store" } });
  }
  return Response.json({ status: "ok", extraction: outcome.extraction, hints: outcome.hints, promptVersion: PROMPT_VERSION }, { headers: { "cache-control": "no-store" } });
}

/** Handle one scan request. */
export async function handleScan(request: Request, deps: ScanDeps): Promise<Response> {
  try {
    const image = await guarded(request, deps);
    if (image instanceof Response) {
      return image;
    }
    const model = pick(deps.model, deps.demoModel, request);
    if (model === null) {
      return errorResponse(STATUS.unavailable, "EXTRACTION_UNAVAILABLE", "scan.unavailable.useDemo");
    }
    return await runExtraction(image, model, deps);
  } catch (error) {
    if (error instanceof GuardUnavailableError) {
      deps.logger.error({ code: error.code }, "guard unavailable, failing closed");
      return errorResponse(STATUS.unavailable, error.code, "scan.unavailable.useDemo");
    }
    if (error instanceof ExtractionError) {
      deps.logger.warn({ code: error.code }, "extraction failed");
      return errorResponse(STATUS.badGateway, error.code, "scan.error.upstream");
    }
    deps.logger.error({ err: error instanceof Error ? error.name : "unknown" }, "scan failed");
    return errorResponse(STATUS.unavailable, "INTERNAL", "scan.error.internal");
  }
}
