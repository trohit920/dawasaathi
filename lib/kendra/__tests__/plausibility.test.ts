/**
 * @file B1 Kendra position checks and the India Post cross-check, on handwritten fixtures.
 * The "Pratapgarh" fixture mimics the real defect: a UP district whose directory points
 * almost all sit about 480 km south (in Chhattisgarh), while its Kendras are in place.
 */
import { expect, test } from "vitest";
import { assembleKendraData } from "../assemble";
import type { SourceKendra } from "../data";
import { checkDirectory, DISTRICT_DISAGREE_KM, districtKey } from "../district-check";
import type { PinDirectoryRecord } from "../pin-directory";
import { implausibleReasons, type PlacedPoint } from "../plausibility";

const HP = "Himachal Pradesh";
/** A ring of directory PIN points around a district centre (about 10 to 30 km out). */
const ring = (district: string, lat: number, lng: number, n = 12, state = HP): PlacedPoint[] => Array.from({ length: n }, (_, i) => ({ lat: lat + 0.1 * Math.cos(i) * (1 + (i % 3)), lng: lng + 0.1 * Math.sin(i) * (1 + (i % 3)), state, district }));
const DIRECTORY = [...ring("Mandi", 31.6, 76.95), ...ring("Shimla", 31.1, 77.3), ...ring("Kangra", 32.1, 76.3)];
const at = (lat: number, lng: number, district = "Mandi", state = HP): PlacedPoint => ({ lat, lng, state, district });

test("a point inside its stated district is plausible whatever its PIN says", () => {
  expect(implausibleReasons([at(31.70, 76.73), at(31.58, 76.92)], DIRECTORY)).toEqual([null, null]);
});

test("a point in another district of the same state is out-of-district", () => {
  expect(implausibleReasons([at(32.1, 76.3, "Mandi")], DIRECTORY)).toEqual(["out-of-district"]);
});

test("a point outside its state's box is out-of-state (0,0 never gets here: it is no-position)", () => {
  expect(implausibleReasons([at(21.2, 81.6, "Mandi")], DIRECTORY)).toEqual(["out-of-state"]);
});

test("3 Kendras on one exact point are a locality centroid", () => {
  expect(implausibleReasons([at(31.6, 76.95), at(31.6, 76.95), at(31.6, 76.95), at(31.61, 76.96)], DIRECTORY)).toEqual(["shared-point", "shared-point", "shared-point", null]);
});

test("a district the directory does not know uses its Kendras' own spread", () => {
  const kendras = [at(31.35, 76.5, "Newdist"), at(31.37, 76.51, "Newdist"), at(31.36, 76.53, "Newdist"), at(31.38, 76.5, "Newdist"), at(32.3, 77.4, "Newdist")];
  expect(implausibleReasons(kendras, DIRECTORY)).toEqual([null, null, null, null, "out-of-district"]);
});

const UP = "Uttar Pradesh";
const PRATAPGARH_DIRECTORY = Array.from({ length: 8 }, (_, i) => ({ pin: `23014${String(i)}`, lat: 21.5 + i * 0.01, lng: 81.5, state: UP, district: "Pratapgarh" }));
const PRATAPGARH_KENDRAS = Array.from({ length: 4 }, (_, i) => ({ lat: 25.9 + i * 0.02, lng: 81.95, state: UP, district: "PRATAPGARH" }));
const SITAPUR_DIRECTORY = [...Array.from({ length: 6 }, (_, i) => ({ pin: `26110${String(i)}`, lat: 27.55 + i * 0.03, lng: 80.68, state: UP, district: "Sitapur" })), { pin: "261199", lat: 24.0, lng: 80.68, state: UP, district: "Sitapur" }];
const SITAPUR_KENDRAS = Array.from({ length: 3 }, (_, i) => ({ lat: 27.57 + i * 0.02, lng: 80.69, state: UP, district: "Sitapur" }));

test("cross-check: a district-wide error is caught, and a single bad point in a good district too", () => {
  const check = checkDirectory([...PRATAPGARH_DIRECTORY, ...SITAPUR_DIRECTORY], [...PRATAPGARH_KENDRAS, ...SITAPUR_KENDRAS]);
  expect(check.districts.map((d) => d.key)).toEqual([districtKey(UP, "Pratapgarh")]);
  expect(check.districts[0]?.distanceKm).toBeGreaterThan(DISTRICT_DISAGREE_KM);
  expect([...check.points.keys()].sort()).toEqual([...PRATAPGARH_DIRECTORY.map((p) => p.pin), "261199"].sort());
});

test("assembled: distrusted directory points are withheld, names kept, the report lists the district", () => {
  const records: PinDirectoryRecord[] = [...PRATAPGARH_DIRECTORY, ...SITAPUR_DIRECTORY].map((p) => ({ ...p, areaName: `Area ${p.pin}`, tehsil: null, flags: [] }));
  const rows: SourceKendra[] = [...PRATAPGARH_KENDRAS.map((k, i) => ({ ...k, pin: `23014${String(i)}` })), ...SITAPUR_KENDRAS.map((k, i) => ({ ...k, pin: `26110${String(i)}` }))].map((k, i) => ({
    storeCode: `K${String(i)}`, pinCode: k.pin, pinValid: true, stateId: 9, stateName: UP, districtName: k.district, kendraAddress: `Shop ${String(i)}, Main Road`, latitude: k.lat, longitude: k.lng, coordStatus: "valid",
  }));
  const built = assembleKendraData({ rows, sourceUrl: "fixture", fetchedAtUtc: "2026-10-04T14:17:23Z" }, records);
  expect(built.pins.dir?.["230140"]).toBeUndefined();
  expect(built.pins.dir?.["261100"]).toBeDefined();
  expect(built.pins.dir?.["261199"]).toBeUndefined();
  expect(built.pinShards.get("23")?.pins["230140"]?.[0]).toBe("Area 230140");
  expect(built.report.directoryCrossCheck.distrustedDistricts.map((d) => d.district)).toEqual(["uttarpradesh|pratapgarh"]);
  expect(built.report.directoryCrossCheck.distrustedPins).toBe(PRATAPGARH_DIRECTORY.length + 1);
  expect(built.report.ranked).toBe(rows.length);
});

test("a1: a Kendra missing from the newest list is listed by PIN as possibly closed, never ranked", () => {
  const row = (code: string): SourceKendra => ({ storeCode: code, pinCode: "175024", pinValid: true, stateId: 2, stateName: "Himachal Pradesh", districtName: "Mandi", kendraAddress: `Shop ${code}, Main Road`, latitude: 31.7017, longitude: 76.7366, coordStatus: "valid" });
  const built = assembleKendraData({ rows: [row("A")], previousRows: [row("A"), row("GONE")], sourceUrl: "fixture", fetchedAtUtc: "2026-10-04T14:17:23Z" }, null);
  expect(built.report.vanished).toEqual(["GONE"]);
  expect(built.pinShards.get("17")?.unranked["175024"]).toEqual([expect.objectContaining({ code: "GONE", status: "unverified", possiblyClosed: true })]);
  expect([...built.kendraShards.values()].flat().map((r) => r[2])).toEqual(["A"]);
});
