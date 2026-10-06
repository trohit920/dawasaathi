/**
 * @file /api/scan handler: guard order, status codes and error bodies.
 */
import { expect, test } from "vitest";
import { GuardUnavailableError } from "../../extract/errors";
import { MAX_IMAGE_BYTES } from "../../guard/image-check";
import { buildScanDeps } from "../deps";
import { handleScan, MAX_BODY_BYTES, readCapped } from "../handle-scan";
import { testDeps } from "./deps";
import { scanRequest, testJpeg } from "./test-image";

/** Parse a JSON response body. */
async function body(response: Response): Promise<Record<string, unknown>> {
  return (await response.json()) as Record<string, unknown>;
}

test("no API key: 503 EXTRACTION_UNAVAILABLE pointing to the demo", async () => {
  const response = await handleScan(scanRequest(testJpeg()), testDeps({ script: null }).deps);
  expect(response.status).toBe(503);
  expect(await body(response)).toEqual({ code: "EXTRACTION_UNAVAILABLE", messageKey: "scan.unavailable.useDemo" });
});

test("missing consent header: 400", async () => {
  const response = await handleScan(scanRequest(testJpeg(), {}), testDeps().deps);
  expect(response.status).toBe(400);
  expect((await body(response)).code).toBe("CONSENT_REQUIRED");
});

test("5 MB file: 413", async () => {
  const big = new Uint8Array(5 * 1024 * 1024).fill(0xff);
  const response = await handleScan(scanRequest(big), testDeps().deps);
  expect(response.status).toBe(413);
});

test("just over 3 MB without content-length: 413 from the byte check", async () => {
  const big = new Uint8Array(MAX_IMAGE_BYTES + 10).fill(0xff);
  const request = scanRequest(big);
  const response = await handleScan(new Request(request.url, { method: "POST", body: await request.arrayBuffer(), headers: { "content-type": request.headers.get("content-type") ?? "", "x-consent": "v1" } }), testDeps().deps);
  expect(response.status).toBe(413);
});

test("text file renamed .jpg: 415", async () => {
  const response = await handleScan(scanRequest(new TextEncoder().encode("not an image at all"), { "x-consent": "v1" }, "fake.jpg"), testDeps().deps);
  expect(response.status).toBe(415);
  expect((await body(response)).code).toBe("UNSUPPORTED_IMAGE");
});

test("missing image field: 400", async () => {
  const response = await handleScan(scanRequest(null), testDeps().deps);
  expect(response.status).toBe(400);
});

test("6 requests in a minute: the 6th is 429 with retry-after", async () => {
  const { deps } = testDeps({ script: null });
  const statuses: number[] = [];
  for (let i = 0; i < 6; i += 1) {
    statuses.push((await handleScan(scanRequest(testJpeg()), deps)).status);
  }
  expect(statuses).toEqual([503, 503, 503, 503, 503, 429]);
  const last = await handleScan(scanRequest(testJpeg()), deps);
  expect(last.headers.get("retry-after")).not.toBeNull();
});

test("successful scan returns the extraction and reconciles the budget", async () => {
  const response = await handleScan(scanRequest(testJpeg()), testDeps().deps);
  expect(response.status).toBe(200);
  const json = await body(response);
  expect(json.status).toBe("ok");
  expect(json.extraction).toMatchObject({ is_medicine_pack: true });
  expect(response.headers.get("cache-control")).toBe("no-store");
});

test("budget exhausted: 503 BUDGET_EXCEEDED, UI falls back to demo", async () => {
  const response = await handleScan(scanRequest(testJpeg()), testDeps({ capUsd: 0.001 }).deps);
  expect(response.status).toBe(503);
  expect(await body(response)).toEqual({ code: "BUDGET_EXCEEDED", messageKey: "scan.unavailable.useDemo" });
});

test("unreadable after retry: 200 with status unreadable", async () => {
  const response = await handleScan(scanRequest(testJpeg()), testDeps({ script: ["schemaInvalid", "schemaInvalid"] }).deps);
  expect(await body(response)).toEqual({ status: "unreadable", code: "SCHEMA_INVALID", messageKey: "scan.unreadable" });
});

test("upstream error: 502 with code only, no stack", async () => {
  const response = await handleScan(scanRequest(testJpeg()), testDeps({ script: [{ status: 500 }] }).deps);
  expect(response.status).toBe(502);
  const json = await body(response);
  expect(Object.keys(json).sort()).toEqual(["code", "messageKey"]);
  expect(JSON.stringify(json)).not.toMatch(/at |Error:/u);
});

test("guard store down: fails closed with 503", async () => {
  const { deps } = testDeps();
  const failing = { ...deps, budget: { reserve: () => Promise.reject(new GuardUnavailableError("BUDGET_UNAVAILABLE", "x")), reconcile: () => Promise.resolve() } };
  const response = await handleScan(scanRequest(testJpeg()), failing);
  expect(response.status).toBe(503);
  expect((await body(response)).code).toBe("BUDGET_UNAVAILABLE");
});

test("a chunked upload without Content-Length is cut off as soon as the cap is passed (bounded memory)", async () => {
  const CHUNK = 64 * 1024;
  const TOTAL_CHUNKS = 1000; // 64 MB if fully read
  let pulled = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller): void {
      if (pulled >= TOTAL_CHUNKS) { controller.close(); return; }
      pulled += 1;
      controller.enqueue(new Uint8Array(CHUNK).fill(0xff));
    },
  });
  const request = new Request("http://localhost/api/scan", { method: "POST", body, headers: { "x-consent": "v1", "content-type": "multipart/form-data; boundary=x" }, duplex: "half" } as RequestInit);
  const response = await handleScan(request, testDeps().deps);
  expect(response.status).toBe(413);
  expect(pulled * CHUNK).toBeLessThanOrEqual(MAX_BODY_BYTES + 2 * CHUNK);
  expect(pulled).toBeLessThan(TOTAL_CHUNKS / 10);
});

test("readCapped returns all chunks under the cap and null over it", async () => {
  const stream = (n: number): ReadableStream<Uint8Array> => new ReadableStream({ start(c): void { for (let i = 0; i < n; i += 1) c.enqueue(new Uint8Array(10)); c.close(); } });
  expect((await readCapped(stream(3), 30))?.length).toBe(3);
  expect(await readCapped(stream(4), 30)).toBeNull();
  expect(await readCapped(null)).toEqual([]);
});

test("rejected uploads count toward the rate limit (limit runs before body parsing)", async () => {
  const { deps } = testDeps({ script: null });
  const statuses: number[] = [];
  for (let i = 0; i < 6; i += 1) {
    statuses.push((await handleScan(scanRequest(new TextEncoder().encode("not an image")), deps)).status);
  }
  expect(statuses).toEqual([415, 415, 415, 415, 415, 429]);
});

test.each([
  ["production without Upstash fails closed", { NODE_ENV: "production", ANTHROPIC_API_KEY: "k", RATE_LIMIT_SALT: "s" }, false],
  ["development without Upstash may scan", { NODE_ENV: "development", ANTHROPIC_API_KEY: "k" }, true],
  ["an unpriced model is refused", { NODE_ENV: "development", ANTHROPIC_API_KEY: "k", EXTRACTION_MODEL: "gpt-4o" }, false],
  ["no key means no model", { NODE_ENV: "development" }, false],
])("buildScanDeps: %s", (_label, env, hasModel) => {
  expect(buildScanDeps(env).model !== null).toBe(hasModel);
});
