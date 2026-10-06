/**
 * @file Kendra geo, compact data build, PIN lookup and address fallback (pure).
 */
import { expect, test } from "vitest";
import { buildKendraData, displayAddress, normaliseMixedScript, type SourceKendra } from "../data";
import { haversineKm, nearest } from "../geo";
import { isValidPin, lookupPin } from "../pin";

const row = (code: string, lat: number | null, lng: number | null, pin: string, extra: Partial<SourceKendra> = {}): SourceKendra => ({
  storeCode: code, pinCode: pin, pinValid: /^[1-9]\d{5}$/u.test(pin), stateId: 7, stateName: "Delhi", districtName: "New Delhi",
  kendraAddress: `Shop ${code}`, latitude: lat, longitude: lng, coordStatus: lat === null ? "missing" : "valid", ...extra,
});
const ROWS = [row("A", 28.6315, 77.2167, "110001"), row("B", 28.6335, 77.2197, "110001"), row("C", 13.0878, 80.2785, "600001", { stateId: 33, stateName: "Tamil Nadu" }), row("D", null, null, "110002"), row("E", 28.7, 77.1, "11009")];

test("haversine: Delhi to Chennai is about 1760 km", () => {
  expect(haversineKm({ lat: 28.6139, lng: 77.209 }, { lat: 13.0827, lng: 80.2707 })).toBeGreaterThan(1700);
  expect(haversineKm({ lat: 28.6139, lng: 77.209 }, { lat: 13.0827, lng: 80.2707 })).toBeLessThan(1800);
  expect(haversineKm({ lat: 10, lng: 10 }, { lat: 10, lng: 10 })).toBe(0);
});

test("nearest returns the closest n in order", () => {
  const points = [{ lat: 13.08, lng: 80.27, id: "chennai" }, { lat: 28.63, lng: 77.22, id: "delhi" }, { lat: 19.07, lng: 72.87, id: "mumbai" }];
  expect(nearest({ lat: 28.6, lng: 77.2 }, points, 2).map((p) => p.id)).toEqual(["delhi", "mumbai"]);
  expect(nearest({ lat: 0, lng: 0 }, points, 0)).toEqual([]);
});

test("build skips rows without valid coordinates and indexes per state", () => {
  const { index, states, pins } = buildKendraData(ROWS);
  expect(index).toHaveLength(4);
  expect(states.get(7)?.map((d) => d.code)).toEqual(["A", "B", "E"]);
  expect(states.get(33)?.map((d) => d.code)).toEqual(["C"]);
  expect(pins.exact["110001"]).toEqual([28.6325, 77.2182]);
  expect(pins.exact["11009"]).toBeUndefined();
});

test.each([
  ["110001", false],
  ["110055", true],
  ["600099", true],
])("PIN %s lookup approximate=%s", (pin, approximate) => {
  expect(lookupPin(buildKendraData(ROWS).pins, pin)?.approximate).toBe(approximate);
});

test.each(["999999", "11000", "abcdef", "0110001", ""])("PIN %j gives no result", (pin) => {
  expect(lookupPin(buildKendraData(ROWS).pins, pin)).toBeNull();
});

test("isValidPin", () => {
  expect(isValidPin(" 110001 ")).toBe(true);
  expect(isValidPin("011000")).toBe(false);
});

test.each([
  ["Shop 1, Main Road", "Shop 1, Main Road"],
  ["\u039a.\u039do-3809/1", "K.No-3809/1"],
  ["Matha\u03c1\u03b1\u03c4\u03b7\u03b9 Building", "Mathapatni Building"],
  ["[contact removed]", "New Delhi, Delhi, 110001"],
  ["", "New Delhi, Delhi, 110001"],
  [" , [contact removed] ", "New Delhi, Delhi, 110001"],
  ["Prop No [contact removed], Shop 3", "Prop No [contact removed], Shop 3"],
])("displayAddress(%j)", (address, expected) => {
  expect(displayAddress({ code: "X", address, district: "New Delhi", state: "Delhi", pin: "110001" })).toBe(expected);
});

test("a Kendra outside its stated state is excluded from ranking and listed as unverified", () => {
  const rows = [row("P", 28.63, 77.21, "110001"), row("Q", 28.64, 77.22, "110002"), row("R", 28.62, 77.2, "110003"), row("X", 28.63, 77.21, "335701", { stateId: 8, stateName: "Rajasthan", districtName: "Ganganagar" }), row("Y", 29.9, 73.88, "335702", { stateId: 8, stateName: "Rajasthan", districtName: "Ganganagar" }), row("Z", 29.91, 73.87, "335703", { stateId: 8, stateName: "Rajasthan", districtName: "Ganganagar" })];
  const directory = new Map(Array.from({ length: 20 }, (_, i) => [`3357${String(10 + i)}`, { lat: 29.5 + i * 0.03, lng: 73.5 + i * 0.03, district: "Ganganagar", state: "Rajasthan" }] as const));
  const { index, states, unverified, pins } = buildKendraData(rows, directory);
  expect(states.get(8)?.map((d) => d.code)).toEqual(["Y", "Z"]);
  expect(index).toHaveLength(5);
  expect(unverified["335701"]?.map((d) => d.code)).toEqual(["X"]);
  expect(pins.p3["335"]).toEqual([29.905, 73.875]);
});

test.each([
  ["B\u0430\u043c\u0432\u043e\u043e Bazar", "Bamboo Bazar"],
  ["Shop 1, Main Road", "Shop 1, Main Road"],
  ["\u039a.\u039do-3809/1", "K.No-3809/1"],
  ["Matha\u03c1\u03b1\u03c4\u03b7\u03b9 Building", "Mathapatni Building"],
  ["\u041c\u043e\u0441\u043a\u0432\u0430", "\u041c\u043e\u0441\u043a\u0432\u0430"],
])("normaliseMixedScript(%j) for display", (text, expected) => {
  expect(normaliseMixedScript(text)).toBe(expected);
});
