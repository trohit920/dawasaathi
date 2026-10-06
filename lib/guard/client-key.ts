/**
 * @file Privacy-preserving client key for rate limiting.
 * The client IP is taken only from a trusted source: on Vercel the platform-set
 * x-vercel-forwarded-for (then x-real-ip / x-forwarded-for, which Vercel overwrites
 * to prevent spoofing; vercel.com/docs/headers/request-headers, checked 2026-10-05);
 * self-hosted, a proxy header named in TRUSTED_IP_HEADER; otherwise one shared local
 * bucket, because client-sent headers can be forged. The key is SHA-256 over IP, a
 * secret salt and the IST date, so raw IPs are never stored and keys rotate daily.
 * Indian carriers put many phones behind one IP (CGNAT), so the per-client key also
 * mixes in a random per-install id the app keeps in localStorage (no account, no PII);
 * a looser IP-only ceiling still applies, because an install id can be regenerated.
 */
import { createHash, randomBytes } from "node:crypto";
import { INSTALL_ID_HEADER } from "./install-header";
import { istDate } from "./ist";

const SALT_BYTES = 32;
/** Per-process salt used only when RATE_LIMIT_SALT is unset outside production. */
const PROCESS_SALT = randomBytes(SALT_BYTES).toString("hex");
/** Key used when no trusted IP source exists (every request shares one bucket). */
export const UNTRUSTED_LOCAL = "untrusted-local";
const VERCEL_HEADERS = ["x-vercel-forwarded-for", "x-real-ip", "x-forwarded-for"] as const;

/** Where the client IP may be read from. */
export type IpSource = { readonly kind: "vercel" } | { readonly kind: "header"; readonly name: string } | { readonly kind: "none" };

/** Choose the IP source from the environment. */
export function ipSourceFromEnv(env: Readonly<Record<string, string | undefined>>): IpSource {
  if (env.VERCEL === "1") {
    return { kind: "vercel" };
  }
  const name = env.TRUSTED_IP_HEADER?.trim().toLowerCase() ?? "";
  return name === "" ? { kind: "none" } : { kind: "header", name };
}

/** First IP in a header value (Vercel and single proxies send one address). */
function firstIp(value: string | null): string | null {
  const ip = value?.split(",")[0]?.trim() ?? "";
  return ip === "" ? null : ip;
}

/** Client IP from the trusted source, or the shared local bucket. */
export function clientIp(headers: Headers, source: IpSource = { kind: "none" }): string {
  if (source.kind === "vercel") {
    for (const name of VERCEL_HEADERS) {
      const ip = firstIp(headers.get(name));
      if (ip !== null) return ip;
    }
    return UNTRUSTED_LOCAL;
  }
  return source.kind === "header" ? (firstIp(headers.get(source.name)) ?? UNTRUSTED_LOCAL) : UNTRUSTED_LOCAL;
}

export { INSTALL_ID_HEADER } from "./install-header";
const INSTALL_ID = /^[A-Za-z0-9_-]{16,64}$/u;

/** The install id from a request, or null when absent or malformed. */
export function installIdOf(headers: Headers): string | null {
  const value = headers.get(INSTALL_ID_HEADER)?.trim() ?? "";
  return INSTALL_ID.test(value) ? value : null;
}

/** Hash IP + salt + IST date (+ install id when given). An empty salt uses the per-process random salt. */
export function clientKey(ip: string, salt: string, nowMs: number = Date.now(), installId: string | null = null): string {
  const effectiveSalt = salt === "" ? PROCESS_SALT : salt;
  const install = installId === null ? "" : `|${installId}`;
  return createHash("sha256").update(`${ip}|${effectiveSalt}|${istDate(nowMs)}${install}`).digest("hex");
}
