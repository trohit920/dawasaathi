/**
 * @file Magic-byte sniffing, size limits, consent header and client keys.
 */
import { expect, test } from "vitest";
import { clientIp, clientKey, ipSourceFromEnv, UNTRUSTED_LOCAL } from "../client-key";
import { checkImage, hasConsent, MAX_IMAGE_BYTES } from "../image-check";
import { istDate } from "../ist";

const bytes = (...values: number[]): Uint8Array => new Uint8Array(values);
const WEBP = bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50);

test.each([
  ["jpeg", bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0), "image/jpeg"],
  ["png", bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0), "image/png"],
  ["webp", WEBP, "image/webp"],
])("accepts %s", (_label, data, mediaType) => {
  expect(checkImage(data)).toEqual({ ok: true, mediaType });
});

test.each([
  ["text renamed .jpg", new TextEncoder().encode("hello, this is not an image"), "UNSUPPORTED_IMAGE"],
  ["gif", new TextEncoder().encode("GIF89a"), "UNSUPPORTED_IMAGE"],
  ["riff but not webp", bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x41, 0x56, 0x49, 0x20), "UNSUPPORTED_IMAGE"],
  ["empty", new Uint8Array(0), "EMPTY_IMAGE"],
  ["over 3 MB", new Uint8Array(MAX_IMAGE_BYTES + 1).fill(0xff), "IMAGE_TOO_LARGE"],
])("rejects %s", (_label, data, code) => {
  expect(checkImage(data)).toEqual({ ok: false, code });
});

test.each([
  ["v1", true],
  ["v2", false],
  [null, false],
])("consent header %j -> %s", (value, expected) => {
  const headers = new Headers(value === null ? {} : { "x-consent": value });
  expect(hasConsent(headers)).toBe(expected);
});

test("client key is a salted daily hash that never contains the IP", () => {
  const t = Date.UTC(2026, 9, 4, 6, 0, 0);
  const key = clientKey("203.0.113.7", "salt", t);
  expect(key).toMatch(/^[0-9a-f]{64}$/u);
  expect(key).not.toContain("203.0.113.7");
  expect(clientKey("203.0.113.7", "salt", t)).toBe(key);
  expect(clientKey("203.0.113.7", "other", t)).not.toBe(key);
  expect(clientKey("203.0.113.7", "salt", t + 86_400_000)).not.toBe(key);
});

test.each([
  ["vercel prefers x-vercel-forwarded-for", { kind: "vercel" }, { "x-vercel-forwarded-for": "198.51.100.7", "x-forwarded-for": "1.1.1.1" }, "198.51.100.7"],
  ["vercel falls back to x-real-ip", { kind: "vercel" }, { "x-real-ip": "198.51.100.2" }, "198.51.100.2"],
  ["vercel falls back to x-forwarded-for", { kind: "vercel" }, { "x-forwarded-for": "198.51.100.1, 10.0.0.1" }, "198.51.100.1"],
  ["self-host trusted header", { kind: "header", name: "x-real-ip" }, { "x-real-ip": "203.0.113.9", "x-forwarded-for": "6.6.6.6" }, "203.0.113.9"],
  ["no trusted source ignores spoofable headers", { kind: "none" }, { "x-forwarded-for": "6.6.6.6", "x-real-ip": "7.7.7.7" }, UNTRUSTED_LOCAL],
  ["trusted header missing", { kind: "header", name: "x-real-ip" }, {}, UNTRUSTED_LOCAL],
] as const)("client IP: %s", (_label, source, headers, expected) => {
  expect(clientIp(new Headers(headers), source)).toBe(expected);
});

test.each([
  [{ VERCEL: "1" }, { kind: "vercel" }],
  [{ TRUSTED_IP_HEADER: " X-Real-IP " }, { kind: "header", name: "x-real-ip" }],
  [{}, { kind: "none" }],
])("ipSourceFromEnv(%j)", (env, expected) => {
  expect(ipSourceFromEnv(env)).toEqual(expected);
});

test("IST date rolls over at 18:30 UTC", () => {
  expect(istDate(Date.UTC(2026, 9, 4, 18, 29))).toBe("2026-10-04");
  expect(istDate(Date.UTC(2026, 9, 4, 18, 30))).toBe("2026-10-05");
});
