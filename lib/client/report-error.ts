/**
 * @file Browser side of the PII-free error beacon (I/O), per
 * .dev/contracts/error-reporting.md. Sends only the error class name, the route pattern
 * (never the URL with its query), the kind, the Next.js digest and the build id. Never
 * throws: reporting must not cause a second failure.
 */
import { installIdHeaders } from "./install-id";

/** Where an error was caught. */
export type ClientErrorKind = "render" | "unhandled-rejection" | "window-error" | "chunk-load" | "worker" | "data-load";

const NAME = /^[A-Za-z][A-Za-z0-9_.]{0,63}$/u;
const DIGEST = /^[A-Za-z0-9]{1,64}$/u;
const LOCALE_SEGMENT = /^\/(en|hi|ta|bn|te|mr|kn|ml|gu)(?=\/|$)/u;
const ROUTE_SAFE = /[^A-Za-z0-9/[\]._-]/gu;
const MAX_ROUTE = 120;

/** Route pattern of a path: locale replaced by [locale], query and unsafe characters dropped. */
export function routePattern(pathname: string): string {
  const path = pathname.split(/[?#]/u)[0] ?? "/";
  const pattern = path.replace(LOCALE_SEGMENT, "/[locale]").replace(ROUTE_SAFE, "").slice(0, MAX_ROUTE);
  return pattern.startsWith("/") ? pattern : `/${pattern}`;
}

/** The beacon body for an error (pure). */
export function beaconBody(error: unknown, pathname: string, kind: ClientErrorKind, buildId: string): Record<string, string> {
  const rawName = error instanceof Error ? error.name : "NonError";
  const digest = typeof error === "object" && error !== null && "digest" in error ? String((error).digest) : "";
  return {
    name: NAME.test(rawName) ? rawName : "Error",
    route: routePattern(pathname),
    kind,
    ...(DIGEST.test(digest) ? { digest } : {}),
    buildId: /^[A-Za-z0-9._-]{1,40}$/u.test(buildId) ? buildId : "unknown",
  };
}

/** Send the beacon; failures are swallowed. */
export function reportClientError(error: unknown, kind: ClientErrorKind): void {
  try {
    const body = JSON.stringify(beaconBody(error, window.location.pathname, kind, process.env.NEXT_PUBLIC_BUILD_ID ?? "local"));
    void fetch("/api/report-error", { method: "POST", keepalive: true, headers: { "content-type": "application/json", ...installIdHeaders() }, body }).catch(() => undefined);
  } catch {
    // Reporting must never throw.
  }
}
