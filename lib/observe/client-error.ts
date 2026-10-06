/**
 * @file POST /api/report-error handler (client error beacon, B5). The payload is a
 * strict schema of non-personal fields only: error class name, route pattern, error
 * kind, Next.js digest and build id. No message, stack, URL query, reading or image is
 * accepted, so no personal data can arrive. Accepted beacons are logged at error level
 * (event "client.error"), which the alert rules in docs/runbook.md count. Nothing is stored.
 */
import "../match/zod-config";
import type { Logger } from "pino";
import { z } from "zod";
import { readJsonBody } from "../guard/body";
import { clientIp, clientKey, installIdOf, type IpSource } from "../guard/client-key";
import { GuardUnavailableError } from "../guard/errors";
import type { RateLimiter, RateLimits } from "../guard/rate-limit";

/** Beacons per client (IP plus install id): a crash loop must not flood the logs. */
export const ERROR_BEACON_LIMITS: RateLimits = { perMinute: 10, perDay: 100, prefix: "rlerr" };
/** Per-IP ceiling (install ids can be rotated, which would flood the alerting). */
export const ERROR_BEACON_IP_LIMITS: RateLimits = { perMinute: 30, perDay: 300, prefix: "rlerrip" };
/** Largest beacon body, in bytes. */
export const MAX_BEACON_BYTES = 1024;
const STATUS = { accepted: 204, invalid: 400, tooMany: 429, unavailable: 503 } as const;

/** The beacon payload. */
export const clientErrorSchema = z.strictObject({
  name: z.string().regex(/^[A-Za-z][A-Za-z0-9_.]{0,63}$/u),
  route: z.string().regex(/^\/[A-Za-z0-9/[\]._-]{0,120}$/u),
  kind: z.enum(["render", "unhandled-rejection", "window-error", "chunk-load", "worker", "data-load"]),
  digest: z.string().regex(/^[A-Za-z0-9]{1,64}$/u).optional(),
  buildId: z.string().regex(/^[A-Za-z0-9._-]{1,40}$/u),
});

/** A validated beacon. */
export type ClientErrorBeacon = z.infer<typeof clientErrorSchema>;

/** Everything the handler needs. */
export interface ClientErrorDeps {
  readonly rateLimiter: RateLimiter;
  /** Per-IP ceiling checked after the per-install limit (absent: not applied). */
  readonly ipRateLimiter?: RateLimiter;
  readonly logger: Logger;
  readonly salt: string;
  readonly ipSource?: IpSource;
  readonly now?: () => number;
}

/** Empty or code-only reply. */
function reply(status: number, code?: string): Response {
  const headers = { "cache-control": "no-store" };
  return code === undefined ? new Response(null, { status, headers }) : Response.json({ code }, { status, headers });
}

/** Handle one beacon. */
export async function handleClientError(request: Request, deps: ClientErrorDeps): Promise<Response> {
  try {
    const ip = clientIp(request.headers, deps.ipSource);
    const nowMs = (deps.now ?? Date.now)();
    const perInstall = await deps.rateLimiter.check(clientKey(ip, deps.salt, nowMs, installIdOf(request.headers)));
    const decision = !perInstall.allowed || deps.ipRateLimiter === undefined ? perInstall : await deps.ipRateLimiter.check(clientKey(ip, deps.salt, nowMs));
    if (!decision.allowed) {
      await request.body?.cancel();
      return reply(STATUS.tooMany, "RATE_LIMITED");
    }
  } catch (error) {
    if (error instanceof GuardUnavailableError) return reply(STATUS.unavailable, "BEACON_UNAVAILABLE");
    throw error;
  }
  const body = await readJsonBody(request, MAX_BEACON_BYTES);
  const parsed = body.ok ? clientErrorSchema.safeParse(body.value) : null;
  if (parsed?.success !== true) return reply(STATUS.invalid, "INVALID_BEACON");
  deps.logger.error({ event: "client.error", ...parsed.data }, "client error");
  return reply(STATUS.accepted);
}
