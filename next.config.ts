/**
 * @file Next.js configuration: service worker (Serwist), pino kept external, the
 * global not-found page (multiple root layouts) and static security headers on every
 * route. The nonce CSP is set per request in middleware.ts.
 */
import withSerwistInit from "@serwist/next";
import type { NextConfig } from "next";
import { swFileName } from "./lib/config/sw-file";
import { SECURITY_HEADERS } from "./lib/security/csp";

/** Service worker file for this build directory (sw.js for the default .next). */
const SW_FILE = swFileName(process.env.NEXT_DIST_DIR);

const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: `public/${SW_FILE}`,
  swUrl: `/${SW_FILE}`,
  disable: process.env.NODE_ENV !== "production",
  reloadOnOnline: false,
  // Precache only the shell assets. public/data (about 4.8 MB) is cached at runtime
  // (stale-while-revalidate in app/sw.ts) when it is first used, not on first visit.
  globPublicPatterns: ["icons/**/*", "demo/**/*", "favicon.ico"],
});

/** Characters of the commit sha used as the public build id. */
const BUILD_ID_LENGTH = 12;

const nextConfig: NextConfig = {
  // Separate build dirs per working copy user: NEXT_DIST_DIR=.next-builder or .next-designer;
  // the default .next is reserved for the owner's demo build.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  reactStrictMode: true,
  // The scan route reads the catalogue for strength hints; ship it with the function on Vercel.
  outputFileTracingIncludes: { "/api/scan": ["./public/data/catalogue.json"], "/api/health": ["./public/data/build-report.json"], "/api/stock-report": ["./public/data/catalogue.json", "./public/data/kendras/states/*.json", "./public/data/kendras/unverified.json"] },
  // Public, build-time values: the grievance contact (contract report-grievance.md) and a
  // build id for the PII-free client error beacon.
  env: {
    NEXT_PUBLIC_GRIEVANCE_CONTACT: process.env.NEXT_PUBLIC_GRIEVANCE_CONTACT ?? process.env.GRIEVANCE_CONTACT ?? "",
    NEXT_PUBLIC_BUILD_ID: (process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.NEXT_PUBLIC_BUILD_ID ?? "local").slice(0, BUILD_ID_LENGTH),
  },
  poweredByHeader: false,
  serverExternalPackages: ["pino"],
  experimental: { globalNotFound: true },
  headers: () => Promise.resolve([{ source: "/:path*", headers: [...SECURITY_HEADERS] }]),
};

export default withSerwist(nextConfig);
