/**
 * @file PIN lookup on the built data through the real lookup adapter (lib/kendra/lookup.ts)
 * with a filesystem fetch over public/data. Named regressions (175037 Cholthra, 175021
 * Bhangrotu, 175024 Sarkaghat), fallbacks, the straight-line distance property, the
 * India Post cross-check, and a sweep over every directory PIN that has ranked Kendras
 * with that exact PIN. Sweep exceptions are written to .local/pin-sweep-exceptions.json
 * and summarised, never hidden.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import type { KendraBuildReport } from "@/lib/kendra/build-report";
import { haversineKm } from "@/lib/kendra/geo";
import { createKendraLookup, type KendraResult, type LookupOutcome } from "@/lib/kendra/lookup";
import { formatPinArea } from "@/lib/kendra/pin";
import type { ShardRow } from "@/lib/kendra/shards";

const DATA = "public/data";
/** Kept out of test-results/, which Playwright wipes on every run. */
const OUT = ".local";
const SAME_PIN_RATE_FLOOR = 0.6;
const TOP_N_RATE_FLOOR = 0.75;
const MIN_CHECKED = 5000;

const fileFetch = (url: string): Promise<Response> => {
  const path = join("public", url);
  return Promise.resolve(existsSync(path) ? new Response(readFileSync(path)) : new Response("", { status: 404 }));
};
const lookup = createKendraLookup(fileFetch);
let rows: ShardRow[] = [];

beforeAll(() => {
  const dir = join(DATA, "kendras", "shards");
  rows = readdirSync(dir).flatMap((n) => JSON.parse(readFileSync(join(dir, n), "utf8")) as ShardRow[]);
});

/** Nearest store codes of an ok outcome. */
const codes = (out: LookupOutcome): string[] => (out.kind === "ok" ? out.nearest.map((k) => k.storeCode) : []);

test("175037 resolves to Cholthra, Sarkaghat, Mandi and ranks the Sarkaghat Kendra first", async () => {
  const out = await lookup.lookupByPin("175037");
  expect(out.kind).toBe("ok");
  if (out.kind !== "ok") return;
  expect(out.point).toMatchObject({ precision: "pin", areaName: "Cholthra", tehsil: "Sarkaghat", district: "Mandi", state: "Himachal Pradesh" });
  expect(formatPinArea({ ...out.point, pin: "175037" })).toBe("175037: Cholthra, Sarkaghat, Mandi");
  expect(codes(out)[0]).toBe("PMBJK00802");
});

test("175024 (Sarkaghat) ranks PMBJK00802 first", async () => {
  const out = await lookup.lookupByPin("175024");
  expect(out.kind === "ok" ? out.point.precision : out.kind).toBe("pin");
  expect(codes(out)[0]).toBe("PMBJK00802");
});

test("175021 (Bhangrotu) ranks its own Kendra cluster first", async () => {
  const out = await lookup.lookupByPin("175021");
  expect(out.kind === "ok" ? out.point : null).toMatchObject({ precision: "pin", areaName: "Bhangrotu", district: "Mandi" });
  expect(out.kind === "ok" ? out.nearest.slice(0, 3).map((k) => k.pin) : []).toEqual(["175021", "175021", "175021"]);
});

test("a PIN with no Kendra and no directory entry falls back to a flagged prefix", async () => {
  const out = await lookup.lookupByPin("175099");
  expect(out.kind === "ok" ? out.point : null).toMatchObject({ precision: "prefix", areaName: null, district: null });
});

test("a PIN no source covers is pin-unknown; malformed PINs are pin-invalid", async () => {
  expect(await lookup.lookupByPin("100001")).toEqual({ kind: "pin-unknown" });
  for (const pin of ["17503", "075037", "abcdef"]) expect(await lookup.lookupByPin(pin)).toEqual({ kind: "pin-invalid" });
});

test("India Post points distrusted by the Kendra cross-check are never precise (UP Pratapgarh 230143)", async () => {
  const report = JSON.parse(readFileSync(join(DATA, "kendras", "build-report.json"), "utf8")) as KendraBuildReport;
  const districts = report.directoryCrossCheck.distrustedDistricts.map((d) => d.district);
  expect(districts).toEqual(expect.arrayContaining(["uttarpradesh|pratapgarh", "uttarpradesh|firozabad"]));
  const out = await lookup.lookupByPin("230143");
  expect(out.kind === "ok" ? out.point.precision : out.kind).not.toBe("pin");
  expect(out.kind === "ok" ? out.point.lat : 0).toBeGreaterThan(25);
});

test("reported distances equal the haversine distance from the lookup point; unranked carry none", async () => {
  for (const pin of ["175037", "175021", "175024", "110001", "560001", "175099", "413102"]) {
    const out = await lookup.lookupByPin(pin);
    expect(out.kind).toBe("ok");
    if (out.kind !== "ok") continue;
    for (const k of out.nearest) {
      const row = rows.find((r) => r[2] === k.storeCode);
      expect(k.distanceKm).toBe(haversineKm(out.point, { lat: row?.[0] ?? 0, lng: row?.[1] ?? 0 }));
    }
    expect(out.unverifiedInArea.every((k: KendraResult) => k.distanceKm === null && k.directionsUrl === null)).toBe(true);
  }
});

test("sweep: the nearest Kendra usually shares the PIN; exceptions are reported", async () => {
  const byPin = new Map<string, ShardRow[]>();
  for (const r of rows) byPin.set(r[6], [...(byPin.get(r[6]) ?? []), r]);
  const exceptions: { pin: string; area: string; nearestPin: string; nearestKm: number; ownPinKm: number; ownInTop5: boolean }[] = [];
  let checked = 0;
  let inTop = 0;
  for (const [pin, own] of byPin) {
    const out = await lookup.lookupByPin(pin);
    if (out.kind !== "ok" || out.point.precision !== "pin") continue;
    checked += 1;
    const top = out.nearest.some((k) => k.pin === pin);
    if (top) inTop += 1;
    const first = out.nearest[0];
    if (first !== undefined && first.pin !== pin) {
      const ownPinKm = Math.min(...own.map((r) => haversineKm(out.point, { lat: r[0], lng: r[1] })));
      exceptions.push({ pin, area: formatPinArea({ ...out.point, pin }), nearestPin: first.pin, nearestKm: Number((first.distanceKm ?? 0).toFixed(1)), ownPinKm: Number(ownPinKm.toFixed(1)), ownInTop5: top });
    }
  }
  exceptions.sort((a, b) => b.ownPinKm - a.ownPinKm);
  const summary = { checked, samePinFirst: checked - exceptions.length, samePinRate: (checked - exceptions.length) / checked, ownPinInTop5Rate: inTop / checked, exceptions: exceptions.length, exceptionsOwnPinOver50Km: exceptions.filter((e) => e.ownPinKm > 50).length };
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "pin-sweep-exceptions.json"), JSON.stringify({ summary, exceptions }, null, 1));
  expect(checked).toBeGreaterThan(MIN_CHECKED);
  expect(summary.samePinRate).toBeGreaterThanOrEqual(SAME_PIN_RATE_FLOOR);
  expect(summary.ownPinInTop5Rate).toBeGreaterThanOrEqual(TOP_N_RATE_FLOOR);
});

test("R7-C1: no PIN is located precisely on a point shared by 3 or more PINs", () => {
  const counts = new Map<string, string[]>();
  for (const name of readdirSync(join(DATA, "pins")).filter((n) => /^\d{2}\.json$/u.test(n))) {
    const shard = JSON.parse(readFileSync(join(DATA, "pins", name), "utf8")) as { pins: Record<string, readonly (string | number | null)[]> };
    for (const [pin, entry] of Object.entries(shard.pins)) {
      const [lat, lng] = [entry[4], entry[5]];
      if (typeof lat === "number" && typeof lng === "number") counts.set(`${lat.toFixed(4)},${lng.toFixed(4)}`, [...(counts.get(`${lat.toFixed(4)},${lng.toFixed(4)}`) ?? []), pin]);
    }
  }
  const shared = [...counts.values()].filter((pins) => pins.length >= 3);
  expect(shared).toEqual([]);
});

test("R7-C1: Kodiakkarai 614807 sits on the Nagapattinam placeholder, so it is not precise", async () => {
  const out = await lookup.lookupByPin("614807");
  expect(out.kind === "ok" ? out.point.precision : out.kind).not.toBe("pin");
  expect(out.kind === "ok" ? out.point.areaName : null).toBe("Kodiakkarai");
});

/** Tester round 7 labelled sample (30 previously unranked Kendras; positions checked by reverse geocoding). */
const WRONG_POSITION = ["PMBJK14628", "PMBJK09682", "PMBJK13209", "PMBJK03178", "PMBJK12020", "PMBJK20128", "PMBJK08599", "PMBJK11145"];
const GOOD_POSITION = ["PMBJK05442", "PMBJK18953", "PMBJK17676", "PMBJK24164", "PMBJK17537", "PMBJK09606", "PMBJK15860", "PMBJK23152", "PMBJK09593", "PMBJK23651", "PMBJK03707", "PMBJK15628", "PMBJK13771", "PMBJK12009", "PMBJK18112", "PMBJK11310", "PMBJK15467", "PMBJK15810", "PMBJK17535"];
const MAX_FALSE_POSITIVE_RATE = 0.1;
const MIN_WRONG_CAUGHT = 6;

test("R7-M1: on the labelled sample, good positions stay ranked (<10% hidden) and clearly wrong ones are unranked", () => {
  const ranked = new Set(rows.map((r) => r[2]));
  const hiddenGood = GOOD_POSITION.filter((c) => !ranked.has(c));
  const caughtWrong = WRONG_POSITION.filter((c) => !ranked.has(c));
  expect(GOOD_POSITION).toHaveLength(19);
  expect(hiddenGood.length / GOOD_POSITION.length).toBeLessThan(MAX_FALSE_POSITIVE_RATE);
  expect(caughtWrong.length).toBeGreaterThanOrEqual(MIN_WRONG_CAUGHT);
});

test("fix-11b: every PIN located precisely has an area name the user can sanity-check", () => {
  const missing: string[] = [];
  for (const name of readdirSync(join(DATA, "pins")).filter((n) => /^\d{2}\.json$/u.test(n))) {
    const shard = JSON.parse(readFileSync(join(DATA, "pins", name), "utf8")) as { pins: Record<string, readonly (string | number | null)[]> };
    for (const [pin, entry] of Object.entries(shard.pins)) if (typeof entry[4] === "number" && (typeof entry[0] !== "string" || entry[0] === "")) missing.push(pin);
  }
  expect(missing).toEqual([]);
});

test("fix-11b: India Post points that disagree with the PIN's own Kendras are not precise", async () => {
  const report = JSON.parse(readFileSync(join(DATA, "kendras", "build-report.json"), "utf8")) as { overruledByOwnKendras: string[] };
  expect(report.overruledByOwnKendras.length).toBeGreaterThan(0);
  for (const pin of report.overruledByOwnKendras.slice(0, 20)) {
    const out = await lookup.lookupByPin(pin);
    expect(out.kind === "ok" || out.kind === "empty" ? out.point.precision : out.kind).toBe("kendra-centroid");
  }
});
