/**
 * @file Per-request nonce CSP. The nonce is passed to Next.js through the request
 * headers (Next applies it to its own scripts) and the policy is set on the response.
 * Pages are dynamically rendered as a result (documented trade-off in README).
 * /api is excluded so the scan route sees the raw stream (its 3 MiB cap is the first limit).
 * Unknown locales are rewritten to a missing child path so the global 404 renders
 * without the locale layout ever calling notFound().
 */
import { type NextRequest, NextResponse } from "next/server";
import { isLocale } from "@/lib/i18n/config";
import { buildCsp, makeNonce } from "@/lib/security/csp";

/** First path segments that are not locales but are real routes. */
const TOP_LEVEL = new Set(["", "api", "icon.png", "apple-icon.png"]);
/** A path under a valid locale that has no page, so the global 404 renders. */
const NOT_FOUND_PATH = "/en/__not_found__";

/** True when the first segment is neither a locale nor a known top-level route. */
export function isUnknownLocalePath(pathname: string): boolean {
  const first = pathname.split("/")[1] ?? "";
  return !TOP_LEVEL.has(first) && !isLocale(first);
}

/** Attach the CSP to every page request. */
export function middleware(request: NextRequest): NextResponse {
  const nonce = makeNonce();
  const csp = buildCsp(nonce, process.env.NODE_ENV !== "production");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = isUnknownLocalePath(request.nextUrl.pathname)
    ? NextResponse.rewrite(new URL(NOT_FOUND_PATH, request.url), { request: { headers: requestHeaders } })
    : NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!api/|_next/static|_next/image|icons/|demo/|data/|sw(?:-[a-z0-9-]+)?\\.js|browser-check\\.js|favicon.ico|manifest.webmanifest).*)",
      missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "purpose", value: "prefetch" }],
    },
  ],
};
