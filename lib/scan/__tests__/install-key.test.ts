/**
 * @file c1: phones behind one carrier IP (CGNAT) get their own scan limit through a
 * random per-install id, while a looser per-IP ceiling still caps the IP.
 */
import { expect, test } from "vitest";
import { clientKey, INSTALL_ID_HEADER, installIdOf } from "../../guard/client-key";
import { MemoryRateLimiter } from "../../guard/rate-limit";
import { handleScan } from "../handle-scan";
import { testDeps } from "./deps";
import { scanRequest, testJpeg } from "./test-image";

const INSTALL_A = "a".repeat(22);
const INSTALL_B = "b".repeat(22);
const headersFor = (install: string | null): Record<string, string> => ({ "x-consent": "v1", "x-vercel-forwarded-for": "198.51.100.9", ...(install === null ? {} : { [INSTALL_ID_HEADER]: install }) });

/** Statuses of n scans from one install. */
async function statuses(deps: ReturnType<typeof testDeps>["deps"], install: string | null, n: number): Promise<number[]> {
  const out: number[] = [];
  for (let i = 0; i < n; i += 1) out.push((await handleScan(scanRequest(testJpeg(), headersFor(install)), deps)).status);
  return out;
}

test("two installs behind one IP each get the full per-client limit", async () => {
  const { deps } = testDeps({ script: null });
  expect(await statuses(deps, INSTALL_A, 6)).toEqual([503, 503, 503, 503, 503, 429]);
  expect(await statuses(deps, INSTALL_B, 5)).toEqual([503, 503, 503, 503, 503]);
});

test("without an install id the IP is one client, as before", async () => {
  const { deps } = testDeps({ script: null });
  expect(await statuses(deps, null, 6)).toEqual([503, 503, 503, 503, 503, 429]);
});

test("the per-IP ceiling still applies across installs", async () => {
  const { deps } = testDeps({ script: null });
  const capped = { ...deps, ipRateLimiter: new MemoryRateLimiter(Date.now, { perMinute: 3, perDay: 100, prefix: "t" }) };
  expect([...(await statuses(capped, INSTALL_A, 2)), ...(await statuses(capped, INSTALL_B, 2))]).toEqual([503, 503, 503, 429]);
});

test.each(["short", "has spaces in it here ok", "x".repeat(65), "bad/chars!!!!!!!!!!!"])("a malformed install id %j is ignored", (value) => {
  expect(installIdOf(new Headers({ [INSTALL_ID_HEADER]: value }))).toBeNull();
});

test("the install id changes the key; the key never contains the raw IP or id", () => {
  const now = Date.parse("2026-10-05T06:00:00Z");
  const a = clientKey("198.51.100.9", "salt", now, INSTALL_A);
  expect(a).not.toBe(clientKey("198.51.100.9", "salt", now, INSTALL_B));
  expect(a).not.toBe(clientKey("198.51.100.9", "salt", now));
  expect(a).toMatch(/^[0-9a-f]{64}$/u);
});

test("SCAN_DISABLED is the kill switch: no model, so scans offer the demo", async () => {
  const { buildScanDeps, scanKillSwitch } = await import("../deps");
  expect(scanKillSwitch({ SCAN_DISABLED: "1" })).toBe(true);
  expect(scanKillSwitch({ SCAN_DISABLED: "TRUE" })).toBe(true);
  expect(scanKillSwitch({ SCAN_DISABLED: "0" })).toBe(false);
  expect(scanKillSwitch({})).toBe(false);
  const deps = buildScanDeps({ ANTHROPIC_API_KEY: "k", SCAN_DISABLED: "1", NODE_ENV: "test" });
  expect(deps.model).toBeNull();
  const response = await handleScan(scanRequest(testJpeg()), deps);
  expect(response.status).toBe(503);
});

test("c4: a measured mean cost lets scans run under a cap smaller than the worst case", async () => {
  const { estimateMaxCostUsd, pricingFor } = await import("../../extract/cost");
  const { DEFAULT_MODEL } = await import("../../extract/anthropic-client");
  const { MemoryCostStats, MIN_SAMPLES } = await import("../../guard/cost-stats");
  const pricing = pricingFor(DEFAULT_MODEL);
  if (pricing === null) throw new TypeError("default model must be priced");
  const capUsd = estimateMaxCostUsd(pricing) / 2;
  const unmeasured = testDeps({ capUsd });
  expect((await handleScan(scanRequest(testJpeg()), unmeasured.deps)).status).toBe(503);
  const stats = new MemoryCostStats();
  for (let i = 0; i < MIN_SAMPLES; i += 1) await stats.record(estimateMaxCostUsd(pricing) / 20);
  const measured = testDeps({ capUsd });
  const response = await handleScan(scanRequest(testJpeg()), { ...measured.deps, costStats: stats });
  expect(response.status).toBe(200);
  expect(measured.logs.join("")).toMatch(/"costUsd":[0-9.e-]+,"reservedUsd":[0-9.e-]+/u);
  expect((await stats.tally()).scans).toBe(MIN_SAMPLES + 1);
});

test("the runtime kill switch turns photo reading off without a redeploy, before any budget is reserved", async () => {
  const { StaticKillSwitch } = await import("../../guard/kill-switch");
  const { deps, logs } = testDeps();
  const response = await handleScan(scanRequest(testJpeg()), { ...deps, killSwitch: new StaticKillSwitch(true) });
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ code: "EXTRACTION_UNAVAILABLE", messageKey: "scan.unavailable.useDemo" });
  expect(logs.join("")).toContain("scan.kill_switch");
  expect((await handleScan(scanRequest(testJpeg()), { ...deps, killSwitch: new StaticKillSwitch(false) })).status).toBe(200);
});
