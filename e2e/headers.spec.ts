/**
 * @file Every route sends the security headers; every page also sends a nonce CSP
 * that changes per request.
 */
import { expect, test } from "@playwright/test";
import { LOCALES } from "../lib/i18n/config";
import { TEST_SW_URL } from "../scripts/test-server";

const PAGE_PATHS = ["/", ...LOCALES.flatMap((l) => [`/${l}`, `/${l}/scan`, `/${l}/confirm`, `/${l}/result`, `/${l}/kendras`, `/${l}/slip`, `/${l}/demo`, `/${l}/evals`, `/${l}/about`]), "/xx/unknown"];
const OTHER_PATHS = [TEST_SW_URL, "/manifest.webmanifest", "/data/catalogue.json", "/demo/strip-01.webp", "/icons/icon-192.png", "/api/scan"];
const STATIC: Readonly<Record<string, string>> = {
  "strict-transport-security": "max-age=63072000; includeSubDomains; preload",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(self), geolocation=(self), microphone=()",
  "cross-origin-opener-policy": "same-origin",
  "x-frame-options": "DENY",
};

test("pages: static headers and a per-request nonce CSP", async ({ request }) => {
  const failures: string[] = [];
  for (const path of PAGE_PATHS) {
    const first = await request.get(path, { maxRedirects: 0 });
    const second = await request.get(path, { maxRedirects: 0 });
    const headers = first.headers();
    for (const [key, value] of Object.entries(STATIC)) {
      if (headers[key] !== value) failures.push(`${path} ${key}=${headers[key] ?? "missing"}`);
    }
    const csp = headers["content-security-policy"] ?? "";
    for (const part of ["default-src 'self'", "'strict-dynamic'", "frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "connect-src 'self'", "img-src 'self' blob: data:"]) {
      if (!csp.includes(part)) failures.push(`${path} csp lacks ${part}`);
    }
    const nonceA = /'nonce-([^']+)'/u.exec(csp)?.[1];
    const nonceB = /'nonce-([^']+)'/u.exec(second.headers()["content-security-policy"] ?? "")?.[1];
    if (nonceA === undefined || nonceA === nonceB) failures.push(`${path} nonce missing or reused`);
  }
  expect(failures).toEqual([]);
});

test("assets and API: static security headers", async ({ request }) => {
  const failures: string[] = [];
  for (const path of OTHER_PATHS) {
    const headers = (await request.get(path)).headers();
    for (const [key, value] of Object.entries(STATIC)) {
      if (headers[key] !== value) failures.push(`${path} ${key}=${headers[key] ?? "missing"}`);
    }
  }
  expect(failures).toEqual([]);
});

test("rendered scripts carry the response nonce", async ({ page }) => {
  const response = await page.goto("/en/demo");
  const nonce = /'nonce-([^']+)'/u.exec(response?.headers()["content-security-policy"] ?? "")?.[1];
  expect(nonce).toBeDefined();
  const scripts = await page.locator("script").evaluateAll((els) => els.map((el) => (el as HTMLScriptElement).nonce));
  expect(scripts.length).toBeGreaterThan(0);
  expect(scripts.every((n) => n === nonce)).toBe(true);
});
