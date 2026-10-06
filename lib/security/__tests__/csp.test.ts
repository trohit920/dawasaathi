/**
 * @file CSP and security header tests.
 */
import { expect, test } from "vitest";
import { buildCsp, makeNonce, SECURITY_HEADERS } from "../csp";

test("production CSP has the nonce, strict-dynamic and no unsafe-eval", () => {
  const csp = buildCsp("abc123", false);
  expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
  expect(csp).not.toContain("unsafe-eval");
  for (const directive of ["default-src 'self'", "img-src 'self' blob: data:", "connect-src 'self'", "frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "worker-src 'self'"]) {
    expect(csp).toContain(directive);
  }
});

test("development CSP allows eval for React dev tooling only", () => {
  expect(buildCsp("n", true)).toContain("'unsafe-eval'");
});

test("nonces are random base64 of 16 bytes", () => {
  const a = makeNonce();
  expect(a).toMatch(/^[A-Za-z0-9+/]{22}==$/u);
  expect(makeNonce()).not.toBe(a);
});

test.each(["Strict-Transport-Security", "X-Content-Type-Options", "Referrer-Policy", "Permissions-Policy", "Cross-Origin-Opener-Policy", "X-Frame-Options"])("static header %s is defined", (key) => {
  expect(SECURITY_HEADERS.some((h) => h.key === key)).toBe(true);
});

test("permissions policy allows camera and geolocation for self only, never microphone", () => {
  expect(SECURITY_HEADERS.find((h) => h.key === "Permissions-Policy")?.value).toBe("camera=(self), geolocation=(self), microphone=()");
});
