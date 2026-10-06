/**
 * @file Display form of a straight-line distance (pure, fix-11 R7-m2). Below 1 km the app
 * says "under 1 km" instead of "0.0 km", because a 0 km reading usually means the lookup
 * point is the Kendra itself (a single-Kendra PIN centroid), not that the user is there.
 */

/** Distances below this are shown as "under 1 km" (km). */
export const UNDER_ONE_KM = 1;
const KM_DECIMALS = 1;

/** Message key and value for a distance: kendra.distance.under1 (no value) or kendra.distance with km. */
export function distanceLabel(distanceKm: number): { readonly key: "kendra.distance.under1" } | { readonly key: "kendra.distance"; readonly km: string } {
  return distanceKm < UNDER_ONE_KM ? { key: "kendra.distance.under1" } : { key: "kendra.distance", km: distanceKm.toFixed(KM_DECIMALS) };
}
