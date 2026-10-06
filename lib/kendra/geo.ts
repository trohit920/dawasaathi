/**
 * @file Geographic helpers (pure): haversine distance and nearest-N selection.
 */

const EARTH_RADIUS_KM = 6371;
const DEGREES_PER_HALF_TURN = 180;
const DEG_TO_RAD = Math.PI / DEGREES_PER_HALF_TURN;
const SQUARE = 2;
const DIAMETER_FACTOR = 2;
const HALF = 0.5;

/** A point with an id. */
export interface Point {
  readonly lat: number;
  readonly lng: number;
}

/** Great-circle distance in kilometres. */
export function haversineKm(a: Point, b: Point): number {
  const dLat = (b.lat - a.lat) * DEG_TO_RAD;
  const dLng = (b.lng - a.lng) * DEG_TO_RAD;
  const h = Math.sin(dLat * HALF) ** SQUARE + Math.cos(a.lat * DEG_TO_RAD) * Math.cos(b.lat * DEG_TO_RAD) * Math.sin(dLng * HALF) ** SQUARE;
  return DIAMETER_FACTOR * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The n nearest items to origin, ascending by distance (ties by input order). */
export function nearest<T extends Point>(origin: Point, items: readonly T[], n: number): (T & { readonly distanceKm: number })[] {
  return items
    .map((item, index) => ({ item, index, distanceKm: haversineKm(origin, item) }))
    .sort((a, b) => a.distanceKm - b.distanceKm || a.index - b.index)
    .slice(0, Math.max(0, n))
    .map(({ item, distanceKm }) => ({ ...item, distanceKm }));
}
