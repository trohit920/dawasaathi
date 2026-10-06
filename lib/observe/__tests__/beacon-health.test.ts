/**
 * @file B5: client error beacon (strict, PII-free, rate limited, logged at error level)
 * and the health report.
 */
import { Writable } from "node:stream";
import { expect, test } from "vitest";
import { beaconBody, routePattern } from "../../client/report-error";
import { MemoryRateLimiter } from "../../guard/rate-limit";
import { type ClientErrorDeps, ERROR_BEACON_IP_LIMITS, ERROR_BEACON_LIMITS, handleClientError } from "../client-error";
import { buildIdOf, healthReport } from "../health";
import { createLogger } from "../logger";

const NOW = Date.parse("2026-10-05T06:00:00Z");
const BEACON = { name: "TypeError", route: "/[locale]/result", kind: "render", digest: "1234567890", buildId: "abc123" };

/** Deps with captured log lines. */
function deps(): { deps: ClientErrorDeps; logs: string[] } {
  const logs: string[] = [];
  const stream = new Writable({ write(chunk: Buffer, _e, cb): void { logs.push(chunk.toString("utf8")); cb(); } });
  return { deps: { rateLimiter: new MemoryRateLimiter(() => NOW, ERROR_BEACON_LIMITS), logger: createLogger({ component: "t", destination: stream }), salt: "s", now: () => NOW }, logs };
}
const post = (body: unknown): Request => new Request("http://localhost/api/report-error", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

test("a valid beacon is 204 and logged at error level (50) as client.error", async () => {
  const { deps: d, logs } = deps();
  expect((await handleClientError(post(BEACON), d)).status).toBe(204);
  const line = JSON.parse(logs[0] ?? "{}") as Record<string, unknown>;
  expect(line).toMatchObject({ level: 50, event: "client.error", name: "TypeError", route: "/[locale]/result" });
});

test.each([
  ["a message", { ...BEACON, message: "Cannot read paracetamol of undefined" }],
  ["a stack", { ...BEACON, stack: "at x" }],
  ["a query in the route", { ...BEACON, route: "/en/kendras?pin=175037" }],
  ["a free-text name", { ...BEACON, name: "error for ravi@example.in" }],
  ["an unknown kind", { ...BEACON, kind: "other" }],
])("a beacon with %s is rejected (400) and not logged", async (_label, body) => {
  const { deps: d, logs } = deps();
  expect((await handleClientError(post(body), d)).status).toBe(400);
  expect(logs).toEqual([]);
});

test("the 11th beacon in a minute is 429", async () => {
  const { deps: d } = deps();
  const statuses: number[] = [];
  for (let i = 0; i < 11; i += 1) statuses.push((await handleClientError(post(BEACON), d)).status);
  expect(statuses.slice(-2)).toEqual([204, 429]);
});

test.each([
  ["/en/result", "/[locale]/result"],
  ["/hi/kendras?pin=175037#x", "/[locale]/kendras"],
  ["/enx/foo", "/enx/foo"],
  ["/ta/slip/<script>", "/[locale]/slip/script"],
])("routePattern(%j) = %j", (path, pattern) => {
  expect(routePattern(path)).toBe(pattern);
});

test("beaconBody keeps only safe fields", () => {
  const err = Object.assign(new RangeError("contains 9876543210"), { digest: "998877" });
  expect(beaconBody(err, "/mr/confirm?x=1", "render", "abc")).toEqual({ name: "RangeError", route: "/[locale]/confirm", kind: "render", digest: "998877", buildId: "abc" });
  expect(beaconBody("boom", "/", "window-error", "bad id!")).toEqual({ name: "NonError", route: "/", kind: "window-error", buildId: "unknown" });
});

const META = { snapshot: "20261004T151713Z", fetched_at_utc: "2026-10-04T15:17:13Z" };
const PROD_OK = { NODE_ENV: "production", ANTHROPIC_API_KEY: "k", UPSTASH_REDIS_REST_URL: "https://u", UPSTASH_REDIS_REST_TOKEN: "t", VERCEL_GIT_COMMIT_SHA: "0123456789abcdef" };

test.each([
  ["all good", PROD_OK, META, NOW, "ok", "enabled"],
  ["kill switch", { ...PROD_OK, SCAN_DISABLED: "1" }, META, NOW, "degraded", "disabled:kill-switch"],
  ["no key", { ...PROD_OK, ANTHROPIC_API_KEY: "" }, META, NOW, "degraded", "disabled:no-key"],
  ["no upstash in production", { NODE_ENV: "production", ANTHROPIC_API_KEY: "k" }, META, NOW, "degraded", "disabled:no-shared-store"],
  ["stale data", PROD_OK, META, NOW + 50 * 86_400_000, "degraded", "enabled"],
  ["no catalogue", PROD_OK, null, NOW, "down", "enabled"],
  ["bad meta", PROD_OK, { snapshot: "x" }, NOW, "down", "enabled"],
] as const)("health: %s", (_label, env, meta, now, status, scan) => {
  const report = healthReport({ env, catalogueMeta: meta, now: new Date(now) });
  expect([report.status, report.scan]).toEqual([status, scan]);
});

test("health reports data version, age and build id; never secrets", () => {
  const report = healthReport({ env: PROD_OK, catalogueMeta: META, now: new Date(NOW) });
  expect(report.data).toEqual({ snapshotId: "20261004T151713Z", fetchedAtUtc: "2026-10-04T15:17:13Z", ageDays: 0, freshness: "fresh" });
  expect(report.buildId).toBe("0123456789ab");
  expect(JSON.stringify(report)).not.toContain("https://u");
  expect(buildIdOf({})).toBe("local");
});

test("R7-m4: rotating install ids cannot flood beacons past the per-IP ceiling", async () => {
  const { deps: d } = deps();
  const capped = { ...d, ipRateLimiter: new MemoryRateLimiter(() => NOW, ERROR_BEACON_IP_LIMITS) };
  const statuses: number[] = [];
  for (let i = 0; i < ERROR_BEACON_IP_LIMITS.perMinute + 1; i += 1) {
    statuses.push((await handleClientError(new Request("http://localhost/api/report-error", { method: "POST", headers: { "x-dawasaathi-install": `install-${String(i).padStart(12, "0")}` }, body: JSON.stringify(BEACON) }), capped)).status);
  }
  expect(statuses.filter((s) => s === 204)).toHaveLength(ERROR_BEACON_IP_LIMITS.perMinute);
  expect(statuses[statuses.length - 1]).toBe(429);
});

test("health reports the local demo memory adapter for reports, and stays degraded", () => {
  const env = { NODE_ENV: "production", LOCAL_DEMO: "1", LOCAL_DEMO_BIND: "127.0.0.1" };
  expect(healthReport({ env, catalogueMeta: META, now: new Date(NOW) })).toMatchObject({ reports: "memory-local-demo", status: "degraded" });
  expect(healthReport({ env: { ...env, LOCAL_DEMO_BIND: undefined }, catalogueMeta: META, now: new Date(NOW) }).reports).toBe("disabled");
});
