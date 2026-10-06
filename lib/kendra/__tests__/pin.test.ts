/**
 * @file PIN lookup order, area names, directory artifacts and the distance property (pure).
 * The Mandi fixture uses the real public coordinates of three Kendras and the India Post
 * point for 175037 to pin the owner-reported bug: the prefix centroid sat beside
 * Bhangrotu, 19 km from the Sarkaghat Kendra.
 */
import fc from "fast-check";
import { expect, test } from "vitest";
import type { PinFile } from "../data";
import { haversineKm, nearest } from "../geo";
import { formatPinArea, lookupPin } from "../pin";
import { buildPinArtifacts, type PinDirectoryRecord, shardKey } from "../pin-directory";

const SARKAGHAT = { code: "PMBJK00802", pin: "175024", lat: 31.7017, lng: 76.7366 };
const BHANGROTU = { code: "PMBJK04055", pin: "175021", lat: 31.6102, lng: 76.9189 };
const NER_CHOWK = { code: "PMBJK06350", pin: "175021", lat: 31.6093, lng: 76.9193 };
const KENDRAS = [BHANGROTU, NER_CHOWK, SARKAGHAT];
const PREFIX_CENTROID: readonly [number, number] = [31.6212, 76.918];

const record = (pin: string, lat: number | null, lng: number | null, names: [string, string | null, string, string]): PinDirectoryRecord => ({
  pin, lat, lng, areaName: names[0], tehsil: names[1], district: names[2], state: names[3], flags: [],
});
const RECORDS = [
  record("175037", 31.7149, 76.6898, ["Cholthra", "Sarkaghat", "Mandi", "Himachal Pradesh"]),
  record("175024", 31.6937, 76.7337, ["Sarkaghat", "Sarkaghat", "Mandi", "Himachal Pradesh"]),
  record("261141", null, null, ["Mahmoodabad", "Mahmoodabad", "Sitapur", "Uttar Pradesh"]),
];
const ARTIFACTS = buildPinArtifacts(RECORDS);
const SHARD = ARTIFACTS.shards.get("17") ?? {};
const PINS: PinFile = {
  dir: ARTIFACTS.dir,
  exact: { "175021": [31.6098, 76.9191], "175024": [31.7017, 76.7366], "261141": [27.3, 81.11] },
  p4: { "1750": PREFIX_CENTROID },
  p3: { "175": PREFIX_CENTROID, "261": [27.2, 81.0] },
};

/** Codes of Kendras nearest to a lookup. */
function ranked(pin: string, usePins: PinFile = PINS): string[] {
  const hit = lookupPin(usePins, pin, SHARD);
  return hit === null ? [] : nearest(hit, KENDRAS, KENDRAS.length).map((k) => k.code);
}

test("175037 uses the India Post point and puts the Sarkaghat Kendra first", () => {
  const hit = lookupPin(PINS, "175037", SHARD);
  expect(hit).toMatchObject({ precision: "pin", approximate: false, areaName: "Cholthra", tehsil: "Sarkaghat", district: "Mandi", state: "Himachal Pradesh" });
  expect(ranked("175037")[0]).toBe("PMBJK00802");
  expect(formatPinArea(hit ?? { pin: "", areaName: null, tehsil: null, district: null })).toBe("175037: Cholthra, Sarkaghat, Mandi");
});

test("without the directory, 175037 falls to a flagged prefix centroid (the old bug, now labelled)", () => {
  const withoutDirectory: PinFile = { exact: PINS.exact, p4: PINS.p4, p3: PINS.p3 };
  const hit = lookupPin(withoutDirectory, "175037");
  expect(hit).toMatchObject({ precision: "prefix", approximate: true, areaName: null });
  expect(ranked("175037", withoutDirectory)[0]).not.toBe("PMBJK00802");
});

test.each([
  ["175024", "pin", "175024: Sarkaghat, Mandi"],
  ["175021", "kendra-centroid", "175021"],
  ["261141", "kendra-centroid", "261141: Mahmoodabad, Sitapur"],
  ["175099", "prefix", "175099"],
] as const)("PIN %s resolves with precision %s and label %j", (pin, precision, label) => {
  const hit = lookupPin(PINS, pin, { ...SHARD, ...ARTIFACTS.shards.get("26") });
  expect(hit?.precision).toBe(precision);
  expect(hit?.approximate).toBe(precision === "prefix");
  expect(hit === null ? null : formatPinArea(hit)).toBe(label);
});

test("175021 ranks its own Bhangrotu cluster first", () => {
  expect(ranked("175021").slice(0, 2).sort()).toEqual(["PMBJK04055", "PMBJK06350"]);
});

test.each(["100001", "990001"])("PIN %s with no Kendra, no directory entry and no prefix gives no result", (pin) => {
  expect(lookupPin(PINS, pin, SHARD)).toBeNull();
});

test.each(["17503", "075037", "abcdef", "1750377", "", " 17 5037"])("invalid PIN %j gives no result", (pin) => {
  expect(lookupPin(PINS, pin, SHARD)).toBeNull();
});

test("surrounding spaces are trimmed", () => {
  expect(lookupPin(PINS, " 175037 ", SHARD)?.pin).toBe("175037");
});

test("artifacts keep names for every PIN but coordinates only for trusted points", () => {
  expect(Object.keys(ARTIFACTS.dir).sort()).toEqual(["175024", "175037"]);
  expect(ARTIFACTS.shards.get("26")?.["261141"]).toEqual(["Mahmoodabad", "Mahmoodabad", "Sitapur", "Uttar Pradesh"]);
  expect(shardKey("175037")).toBe("17");
});

test("malformed directory PINs are dropped from the artifacts", () => {
  const built = buildPinArtifacts([record("07503", 31, 76, ["X", null, "Y", "Z"])]);
  expect(built.dir).toEqual({});
  expect(built.shards.size).toBe(0);
});

const latitude = fc.double({ min: 6, max: 37.6, noNaN: true });
const longitude = fc.double({ min: 68, max: 97.5, noNaN: true });
const point = fc.record({ lat: latitude, lng: longitude });

test("property: every reported distance equals the haversine distance from the lookup point, ascending", () => {
  fc.assert(
    fc.property(point, fc.array(point, { minLength: 1, maxLength: 30 }), fc.integer({ min: 1, max: 10 }), (origin, items, n) => {
      const result = nearest(origin, items, n);
      result.forEach((item, i) => {
        expect(item.distanceKm).toBe(haversineKm(origin, item));
        if (i > 0) {
          expect(item.distanceKm).toBeGreaterThanOrEqual(result[i - 1]?.distanceKm ?? 0);
        }
      });
      return result.length === Math.min(n, items.length);
    }),
    { seed: 42, numRuns: 300 },
  );
});
