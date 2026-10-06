/**
 * @file Distances under 1 km read "under 1 km", never "0 km".
 */
import { expect, test } from "vitest";
import { distanceLabel } from "../distance-label";

test.each([
  [0, { key: "kendra.distance.under1" }],
  [0.99, { key: "kendra.distance.under1" }],
  [1, { key: "kendra.distance", km: "1.0" }],
  [4.66, { key: "kendra.distance", km: "4.7" }],
])("distanceLabel(%f)", (km, label) => {
  expect(distanceLabel(km)).toEqual(label);
});
