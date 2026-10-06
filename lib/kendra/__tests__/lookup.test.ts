/**
 * @file Kendra lookup adapter against an in-memory fake fetch (no network): outcome kinds,
 * ranking only verified Kendras, straight-line distances from the point, progress, and
 * load failures that are always "load-failed" and retry cleanly.
 */
import { expect, test } from "vitest";
import { assembleKendraData } from "../assemble";
import type { SourceKendra } from "../data";
import { haversineKm } from "../geo";
import { createKendraLookup, type FetchLike, type LookupProgress, MAX_RADIUS_KM } from "../lookup";
import type { PinDirectoryRecord } from "../pin-directory";

const kendra = (code: string, pin: string, lat: number | null, lng: number | null, address = `Shop ${code}, Main Road`): SourceKendra => ({
  storeCode: code, pinCode: pin, pinValid: true, stateId: 2, stateName: "Himachal Pradesh", districtName: "Mandi", kendraAddress: address, latitude: lat, longitude: lng, coordStatus: lat === null ? "missing" : "valid",
});
const ROWS = [kendra("PMBJK04055", "175021", 31.6102, 76.9189), kendra("PMBJK00802", "175024", 31.7017, 76.7366), kendra("PMBJK99999", "175037", 31.712, 76.69, "-"), kendra("PMBJK88888", "744101", null, null)];
const record = (pin: string, lat: number, lng: number, names: [string, string | null, string, string]): PinDirectoryRecord => ({ pin, lat, lng, areaName: names[0], tehsil: names[1], district: names[2], state: names[3], flags: [] });
const RECORDS = [record("175037", 31.7149, 76.6898, ["Cholthra", "Sarkaghat", "Mandi", "Himachal Pradesh"]), record("744101", 11.6234, 92.7265, ["Port Blair", null, "South Andaman", "Andaman and Nicobar Islands"])];
const BUILT = assembleKendraData({ rows: ROWS, sourceUrl: "fixture", fetchedAtUtc: "2026-10-04T14:17:23Z" }, RECORDS);
const FILES: Record<string, unknown> = {
  "/data/kendras/manifest.json": BUILT.manifest,
  ...Object.fromEntries([...BUILT.kendraShards].map(([k, v]) => [`/data/kendras/shards/${k}.json`, v])),
  ...Object.fromEntries([...BUILT.pinShards].map(([k, v]) => [`/data/pins/${k}.json`, v])),
};
const POSITION = new Map(ROWS.map((r) => [r.storeCode, { lat: r.latitude ?? 0, lng: r.longitude ?? 0 }]));

/** Fake fetch serving FILES; listed URLs fail as given. */
function fakeFetch(failures: Record<string, "network" | number | "garbage"> = {}): FetchLike & { calls: string[] } {
  const calls: string[] = [];
  const fn = (url: string): Promise<Response> => {
    calls.push(url);
    const failure = failures[url];
    if (failure === "network") return Promise.reject(new TypeError("offline"));
    if (failure === "garbage") return Promise.resolve(new Response("{not json", { status: 200 }));
    if (typeof failure === "number") return Promise.resolve(new Response("", { status: failure }));
    const body = FILES[url];
    return Promise.resolve(body === undefined ? new Response("", { status: 404 }) : new Response(JSON.stringify(body), { status: 200, headers: { "content-length": String(JSON.stringify(body).length) } }));
  };
  return Object.assign(fn, { calls });
}

test("175037: India Post point, names, Sarkaghat first, distances straight-line from the point", async () => {
  const out = await createKendraLookup(fakeFetch()).lookupByPin("175037");
  expect(out.kind).toBe("ok");
  if (out.kind !== "ok") return;
  expect(out.point).toMatchObject({ precision: "pin", pin: "175037", areaName: "Cholthra", tehsil: "Sarkaghat", district: "Mandi" });
  expect(out.nearest.map((k) => k.storeCode)).toEqual(["PMBJK00802", "PMBJK04055"]);
  for (const k of out.nearest) {
    expect(k.locationStatus).toBe("verified");
    expect(k.distanceKm).toBe(haversineKm(out.point, POSITION.get(k.storeCode) ?? { lat: 0, lng: 0 }));
    expect(k.directionsUrl).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=31\.\d+,76\.\d+$/u);
  }
  expect(out.unverifiedInArea).toEqual([expect.objectContaining({ storeCode: "PMBJK99999", locationStatus: "weak-address", distanceKm: null, directionsUrl: null })]);
});

test.each([
  ["175021", "kendra-centroid"],
  ["175099", "prefix"],
] as const)("PIN %s is located with precision %s", async (pin, precision) => {
  const out = await createKendraLookup(fakeFetch()).lookupByPin(pin);
  expect(out.kind === "ok" ? out.point.precision : out.kind).toBe(precision);
});

test.each(["17503", "075037", "abc", ""])("invalid PIN %j is pin-invalid without any fetch", async (pin) => {
  const fetchFn = fakeFetch();
  expect(await createKendraLookup(fetchFn).lookupByPin(pin)).toEqual({ kind: "pin-invalid" });
  expect(fetchFn.calls).toEqual([]);
});

test("a PIN no source covers is pin-unknown (a missing name shard is not a failure)", async () => {
  expect(await createKendraLookup(fakeFetch()).lookupByPin("100001")).toEqual({ kind: "pin-unknown" });
});

test("a PIN with only unranked Kendras is empty but still lists them without distances", async () => {
  const out = await createKendraLookup(fakeFetch()).lookupByPin("744101");
  expect(out).toMatchObject({ kind: "empty", point: { precision: "pin", pin: "744101" } });
  expect(out.kind === "empty" ? out.unverifiedInArea : []).toEqual([expect.objectContaining({ storeCode: "PMBJK88888", locationStatus: "unverified", distanceKm: null, directionsUrl: null })]);
});

test("coordinates beyond the radius give empty with the point", async () => {
  const out = await createKendraLookup(fakeFetch()).lookupByCoords(13.08, 80.27);
  expect(out).toMatchObject({ kind: "empty", point: { precision: "geolocation", pin: null }, unverifiedInArea: [] });
  expect(MAX_RADIUS_KM).toBeGreaterThan(0);
});

test.each([
  ["/data/kendras/manifest.json", "network"],
  ["/data/pins/17.json", 500],
  ["/data/kendras/shards/17.json", "garbage"],
  ["/data/pins/17.json", 503],
  ["/data/kendras/shards/17.json", "network"],
] as const)("a failure loading %s is load-failed, never empty", async (url, failure) => {
  const failing = fakeFetch({ [url]: failure });
  const lookup = createKendraLookup(failing);
  expect(await lookup.lookupByPin("175037")).toEqual({ kind: "load-failed", retryable: true });
});

test("a failed file is forgotten so the same lookup instance can retry", async () => {
  let fail = true;
  const fetchFn: FetchLike = (url) => (fail && url.endsWith("manifest.json") ? Promise.reject(new TypeError("offline")) : fakeFetch()(url));
  const lookup = createKendraLookup(fetchFn);
  expect((await lookup.lookupByCoords(31.7, 76.73)).kind).toBe("load-failed");
  fail = false;
  expect((await lookup.lookupByCoords(31.7, 76.73)).kind).toBe("ok");
});

test("progress reports loaded bytes and a known total", async () => {
  const seen: LookupProgress[] = [];
  await createKendraLookup(fakeFetch()).lookupByPin("175037", (p) => seen.push(p));
  const last = seen[seen.length - 1];
  expect(last?.loadedBytes).toBeGreaterThan(0);
  expect(last?.totalBytes).toBe(last?.loadedBytes);
});
