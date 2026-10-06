/**
 * @file Local demo mode end to end: in production mode without Upstash, reports, stock
 * reports and photo reading use memory only with LOCAL_DEMO=1, a local Host, and no VERCEL
 * or CI; otherwise they keep failing closed. Deploy readiness fails while it is set.
 */
import { expect, test } from "vitest";
import { buildReportDeps } from "../../report/deps";
import { handleReport } from "../../report/handle-report";
import { buildScanDeps } from "../../scan/deps";
import { handleScan } from "../../scan/handle-scan";
import { scanRequest, testJpeg } from "../../scan/__tests__/test-image";
import { buildStockDeps } from "../../stock/deps";
import { handleStockReport } from "../../stock/handle";
import { deployReadiness } from "../readiness";

const PROD = { NODE_ENV: "production" };
const REPORT = { resultKind: "MATCH", drugCodes: [], reason: "other", dataVersion: "unknown", locale: "en", source: "demo" };
const report = (host: string): Request => new Request("http://x/api/report", { method: "POST", headers: { host, "x-dawasaathi-install": "local-demo-install-01" }, body: JSON.stringify(REPORT) });

test.each([
  ["no flag", PROD, "localhost:3000", 503],
  ["flag, local host", { ...PROD, LOCAL_DEMO: "1", LOCAL_DEMO_BIND: "127.0.0.1" }, "localhost:3000", 202],
  ["flag, 127.0.0.1", { ...PROD, LOCAL_DEMO: "1", LOCAL_DEMO_BIND: "127.0.0.1" }, "127.0.0.1:3000", 202],
  ["flag, LAN host", { ...PROD, LOCAL_DEMO: "1", LOCAL_DEMO_BIND: "127.0.0.1" }, "192.168.1.20:3000", 503],
  ["flag on Vercel", { ...PROD, LOCAL_DEMO: "1", LOCAL_DEMO_BIND: "127.0.0.1", VERCEL: "1" }, "localhost:3000", 503],
  ["flag on CI", { ...PROD, LOCAL_DEMO: "1", LOCAL_DEMO_BIND: "127.0.0.1", CI: "true" }, "localhost:3000", 503],
] as const)("problem report, %s: %i", async (_label, env, host, status) => {
  expect((await handleReport(report(host), buildReportDeps(env))).status).toBe(status);
});

test("stock reports follow the same guards (local: accepted or validated; LAN: 503)", async () => {
  const body = JSON.stringify({ storeCode: "PMBJK00000", drugCode: 1, found: true, dataVersion: "unknown", locale: "en" });
  const deps = buildStockDeps({ ...PROD, LOCAL_DEMO: "1", LOCAL_DEMO_BIND: "127.0.0.1" }, "lib/stock/__tests__/no-data");
  const local = await handleStockReport(new Request("http://x/api/stock-report", { method: "POST", headers: { host: "localhost:3000" }, body }), deps);
  expect(local.status).toBe(400);
  const lan = await handleStockReport(new Request("http://x/api/stock-report", { method: "POST", headers: { host: "10.0.0.5:3000" }, body }), deps);
  expect(lan.status).toBe(503);
});

test("photo reading: the demo model is released only for local requests", async () => {
  const deps = buildScanDeps({ ...PROD, LOCAL_DEMO: "1", LOCAL_DEMO_BIND: "127.0.0.1", ANTHROPIC_API_KEY: "k" });
  expect(deps.model).toBeNull();
  expect(deps.demoModel?.allows(new Request("http://x", { headers: { host: "localhost:3000" } }))).toBe(true);
  expect(deps.demoModel?.allows(new Request("http://x", { headers: { host: "10.0.0.5" } }))).toBe(false);
  expect(buildScanDeps({ ...PROD, LOCAL_DEMO: "1", LOCAL_DEMO_BIND: "127.0.0.1", VERCEL: "1", ANTHROPIC_API_KEY: "k" }).demoModel).toBeUndefined();
  const lan = await handleScan(scanRequest(testJpeg(), { "x-consent": "v1", host: "10.0.0.5:3000" }), { ...deps });
  expect(lan.status).toBe(503);
});

test("deploy readiness fails while LOCAL_DEMO is set", () => {
  const ready = { env: { GRIEVANCE_CONTACT: "a@b.in", UPSTASH_REDIS_REST_URL: "u", UPSTASH_REDIS_REST_TOKEN: "t", RATE_LIMIT_SALT: "s", DATA_PERMISSION_GRANTED: "true", ANTHROPIC_API_KEY: "k", LOCAL_DEMO: "1", LOCAL_DEMO_BIND: "127.0.0.1" }, permissionStatus: "granted" as const, catalogueFetchedAtUtc: "2026-10-04T15:17:13Z", now: new Date("2026-10-05T00:00:00Z") };
  expect(deployReadiness(ready).errors.map((e) => e.code)).toEqual(["LOCAL_DEMO_SET"]);
});

test("LOCAL_DEMO without the loopback bind (a forged Host header on a public server) still fails closed", async () => {
  expect((await handleReport(report("localhost:3000"), buildReportDeps({ ...PROD, LOCAL_DEMO: "1" }))).status).toBe(503);
  expect((await handleReport(report("localhost:3000"), buildReportDeps({ ...PROD, LOCAL_DEMO: "1", LOCAL_DEMO_BIND: "0.0.0.0" }))).status).toBe(503);
});
