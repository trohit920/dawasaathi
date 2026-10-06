/**
 * @file Deploy-readiness rules: the grievance contact, Upstash, salt, permission and data
 * age gate a production deploy; missing key, kill switch and stale data only warn.
 */
import { expect, test } from "vitest";
import { deployReadiness, parseEnvFile, type ReadinessFacts } from "../readiness";

const READY: ReadinessFacts = {
  env: { GRIEVANCE_CONTACT: "grievance@example.org", UPSTASH_REDIS_REST_URL: "https://u", UPSTASH_REDIS_REST_TOKEN: "t", RATE_LIMIT_SALT: "s", DATA_PERMISSION_GRANTED: "true", ANTHROPIC_API_KEY: "k" },
  permissionStatus: "granted",
  catalogueFetchedAtUtc: "2026-10-04T15:17:13Z",
  now: new Date("2026-10-05T00:00:00Z"),
};
const codes = (facts: ReadinessFacts): { errors: string[]; warnings: string[] } => {
  const r = deployReadiness(facts);
  return { errors: r.errors.map((e) => e.code), warnings: r.warnings.map((w) => w.code) };
};

test("a fully configured deploy is ready with no findings", () => {
  expect(codes(READY)).toEqual({ errors: [], warnings: [] });
});

test.each([
  ["no grievance contact", { GRIEVANCE_CONTACT: "" }, "GRIEVANCE_CONTACT_MISSING"],
  ["no Upstash token", { UPSTASH_REDIS_REST_TOKEN: undefined }, "UPSTASH_MISSING"],
  ["no salt", { RATE_LIMIT_SALT: " " }, "RATE_LIMIT_SALT_MISSING"],
  ["permission flag off", { DATA_PERMISSION_GRANTED: "false" }, "DATA_PERMISSION_NOT_RECORDED"],
])("%s blocks the deploy", (_label, patch, code) => {
  expect(codes({ ...READY, env: { ...READY.env, ...patch } }).errors).toEqual([code]);
});

test("the public grievance variable alone is enough", () => {
  expect(codes({ ...READY, env: { ...READY.env, GRIEVANCE_CONTACT: undefined, NEXT_PUBLIC_GRIEVANCE_CONTACT: "x@y.in" } }).errors).toEqual([]);
});

test("the in-code permission status must also say granted", () => {
  expect(codes({ ...READY, permissionStatus: "requested" }).errors).toEqual(["DATA_PERMISSION_NOT_RECORDED"]);
});

test.each([
  [50, [], ["DATA_STALE"]],
  [120, ["DATA_EXPIRED"], []],
])("data %i days old", (days, errors, warnings) => {
  expect(codes({ ...READY, now: new Date(Date.parse(READY.catalogueFetchedAtUtc ?? "") + days * 86_400_000) })).toEqual({ errors, warnings });
});

test("missing data blocks; missing key and kill switch only warn", () => {
  expect(codes({ ...READY, catalogueFetchedAtUtc: null }).errors).toEqual(["DATA_MISSING"]);
  expect(codes({ ...READY, env: { ...READY.env, ANTHROPIC_API_KEY: "", SCAN_DISABLED: "1" } })).toEqual({ errors: [], warnings: ["SCAN_KEY_MISSING", "SCAN_KILL_SWITCH_ON"] });
});

test("parseEnvFile reads vercel pull output", () => {
  expect(parseEnvFile('# Created by Vercel CLI\nGRIEVANCE_CONTACT="a@b.in"\nRATE_LIMIT_SALT=xyz\nexport X=\'q\'\n\nBAD LINE')).toEqual({ GRIEVANCE_CONTACT: "a@b.in", RATE_LIMIT_SALT: "xyz", X: "q" });
});

test("R7-M3: a fetch time in the future blocks the deploy", () => {
  expect(codes({ ...READY, catalogueFetchedAtUtc: "2099-01-01T00:00:00Z" }).errors).toEqual(["DATA_MISSING"]);
});
