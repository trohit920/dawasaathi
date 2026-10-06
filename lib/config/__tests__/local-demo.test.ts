/**
 * @file Local demo mode guards: flag value, Vercel and CI refusal, localhost-only requests.
 */
import { expect, test } from "vitest";
import { isLocalRequest, localDemoAllows, localDemoState } from "../local-demo";

const req = (host: string): Request => new Request("http://x/api/report", { headers: { host } });

test.each([
  [{}, "off"],
  [{ LOCAL_DEMO: "0" }, "off"],
  [{ LOCAL_DEMO: "true" }, "off"],
  [{ LOCAL_DEMO: "1" }, "refused"],
  [{ LOCAL_DEMO: "1", LOCAL_DEMO_BIND: "0.0.0.0" }, "refused"],
  [{ LOCAL_DEMO: "1", LOCAL_DEMO_BIND: "127.0.0.1" }, "on"],
  [{ LOCAL_DEMO: "1", LOCAL_DEMO_BIND: "127.0.0.1", VERCEL: "1" }, "refused"],
  [{ LOCAL_DEMO: "1", LOCAL_DEMO_BIND: "127.0.0.1", CI: "true" }, "refused"],
] as const)("localDemoState(%j) = %s", (env, state) => {
  expect(localDemoState(env)).toBe(state);
});

test.each([
  ["localhost:3000", true],
  ["127.0.0.1:3100", true],
  ["[::1]:3000", true],
  ["LOCALHOST", true],
  ["192.168.1.20:3000", false],
  ["dawasaathi.example.org", false],
  ["localhost.evil.com", false],
  ["", false],
])("isLocalRequest(host %j) = %s", (host, local) => {
  expect(isLocalRequest(req(host))).toBe(local);
});

test("memory adapters are allowed only with the flag on and a local request", () => {
  const bound = { LOCAL_DEMO: "1", LOCAL_DEMO_BIND: "127.0.0.1" };
  expect(localDemoAllows(bound, req("localhost:3000"))).toBe(true);
  expect(localDemoAllows(bound, req("192.168.1.20:3000"))).toBe(false);
  expect(localDemoAllows({ ...bound, VERCEL: "1" }, req("localhost:3000"))).toBe(false);
  expect(localDemoAllows({ LOCAL_DEMO: "1" }, req("localhost:3000"))).toBe(false);
  expect(localDemoAllows({}, req("localhost:3000"))).toBe(false);
});
