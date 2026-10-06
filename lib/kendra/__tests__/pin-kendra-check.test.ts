/**
 * @file fix-11b: an India Post point far from the PIN's own Kendras is overruled by their median.
 */
import { expect, test } from "vitest";
import { PIN_KENDRA_DISAGREE_KM, pinsOverruledByKendras } from "../pin-kendra-check";

const HP = "Himachal Pradesh";
const dir = (pin: string, lat: number, lng: number) => ({ pin, lat, lng, state: HP, district: "Mandi" });
const k = (pin: string, lat: number, lng: number, district = "Mandi") => ({ pin, lat, lng, state: HP, district });

test("a point 20 km from its own Kendras is overruled by their median", () => {
  const out = pinsOverruledByKendras([dir("175024", 31.52, 76.73)], [k("175024", 31.70, 76.73), k("175024", 31.71, 76.74)]);
  expect(out.get("175024")).toEqual([31.705, 76.735]);
});

test("a point within 15 km of its own Kendras stays", () => {
  expect(PIN_KENDRA_DISAGREE_KM).toBe(15);
  expect(pinsOverruledByKendras([dir("175024", 31.62, 76.73)], [k("175024", 31.70, 76.73)]).size).toBe(0);
});

test("a Kendra in another district (likely a wrong PIN in the source) is not evidence", () => {
  expect(pinsOverruledByKendras([dir("175024", 31.52, 76.73)], [k("175024", 31.70, 76.73, "Hamirpur")]).size).toBe(0);
});

test("a PIN with no own Kendra keeps its point", () => {
  expect(pinsOverruledByKendras([dir("175037", 31.71, 76.69)], [k("175024", 31.70, 76.73)]).size).toBe(0);
});
