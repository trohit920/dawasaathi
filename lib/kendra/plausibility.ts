/**
 * @file Kendra position plausibility (pure, fix-11 R7-M1). The test is "the point lies in
 * the stated state and district". The Kendra's own PIN is not used, because the source PIN
 * is often wrong while the point is right. A Kendra is unranked when its point:
 * - lies outside its stated state (robust bounding box of the India Post points of that
 *   state, widened by STATE_MARGIN_KM);
 * - lies outside its stated district: farther from the district centre than the district
 *   radius. The centre is the median of the district's India Post points, or of its
 *   Kendras when the directory has too few or disagrees. The radius is the largest of
 *   DISTRICT_FLOOR_KM, DIRECTORY_SPREAD_FACTOR x the 95th-percentile directory distance
 *   and KENDRA_SPREAD_FACTOR x the 75th-percentile Kendra distance;
 * - is shared exactly by SHARED_POINT_MIN or more Kendras (a locality centroid).
 * Thresholds were chosen on the tester's labelled 30-Kendra sample (round 7) and are
 * named here so they can be re-tuned on a larger labelled set.
 */
import { districtKey } from "./district-check";
import { haversineKm, type Point } from "./geo";

/** Why a position failed. */
export type ImplausibleReason = "out-of-state" | "out-of-district" | "shared-point";

/** A located Kendra (or directory PIN point) with its stated state and district. */
export interface PlacedPoint extends Point {
  readonly state: string;
  readonly district: string;
}

/** Smallest district radius (km). */
export const DISTRICT_FLOOR_KM = 50;
/** Multiplier on the 95th-percentile distance of the district's directory points. */
export const DIRECTORY_SPREAD_FACTOR = 1.3;
export const DIRECTORY_SPREAD_QUANTILE = 0.95;
/** Multiplier on the 75th-percentile distance of the district's Kendras (they cluster in towns). */
export const KENDRA_SPREAD_FACTOR = 2.5;
export const KENDRA_SPREAD_QUANTILE = 0.75;
/** Directory points and Kendras a district needs before its own centre is used. */
export const MIN_DIRECTORY_POINTS = 5;
export const MIN_DISTRICT_KENDRAS = 4;
/** Directory and Kendra centres farther apart than this: use the Kendra centre (the directory district is wrong). */
export const CENTRE_AGREE_KM = 50;
/** State box: these quantiles of the state's directory points, widened by STATE_MARGIN_KM. */
export const STATE_LOW_QUANTILE = 0.002;
export const STATE_HIGH_QUANTILE = 0.998;
export const STATE_MARGIN_KM = 40;
export const MIN_STATE_POINTS = 20;
/** Kendras sharing one exact point that marks it as a locality centroid. */
export const SHARED_POINT_MIN = 3;
const KM_PER_DEGREE = 111;
/** Indexes of a state box [minLat, minLng, maxLat, maxLng]. */
const MIN_LAT = 0;
const MIN_LNG = 1;
const MAX_LAT = 2;
const MAX_LNG = 3;
const HALF = 0.5;
/** Divisor that tells odd-length lists from even-length ones. */
const PAIR = 2;

/** Median of a non-empty list. */
function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length * HALF);
  return sorted.length % PAIR === 1 ? (sorted[mid] ?? 0) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) * HALF;
}

/** Nearest-rank quantile of a non-empty list. */
function quantile(values: readonly number[], q: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1))] ?? 0;
}

/** Median point. */
function medianPoint(points: readonly Point[]): Point {
  return { lat: median(points.map((p) => p.lat)), lng: median(points.map((p) => p.lng)) };
}

/** Points grouped by a key. */
function group<T extends PlacedPoint>(points: readonly T[], key: (p: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const p of points) out.set(key(p), [...(out.get(key(p)) ?? []), p]);
  return out;
}

/** A district's centre and radius. */
interface Zone { readonly centre: Point; readonly radiusKm: number }

/** Centre and radius for every district with enough points. */
export function districtZones(kendras: readonly PlacedPoint[], directory: readonly PlacedPoint[]): Map<string, Zone> {
  const byKey = (p: PlacedPoint): string => districtKey(p.state, p.district);
  const kGroups = group(kendras, byKey);
  const dGroups = group(directory, byKey);
  const zones = new Map<string, Zone>();
  for (const key of new Set([...kGroups.keys(), ...dGroups.keys()])) {
    const kv = kGroups.get(key) ?? [];
    const dv = dGroups.get(key) ?? [];
    const kc = kv.length >= MIN_DISTRICT_KENDRAS ? medianPoint(kv) : null;
    const dcRaw = dv.length >= MIN_DIRECTORY_POINTS ? medianPoint(dv) : null;
    const dc = dcRaw !== null && kc !== null && haversineKm(dcRaw, kc) > CENTRE_AGREE_KM ? null : dcRaw;
    const centre = dc ?? kc;
    if (centre === null) continue;
    const radii = [DISTRICT_FLOOR_KM];
    if (dc !== null) radii.push(DIRECTORY_SPREAD_FACTOR * quantile(dv.map((p) => haversineKm(centre, p)), DIRECTORY_SPREAD_QUANTILE));
    if (kc !== null) radii.push(KENDRA_SPREAD_FACTOR * quantile(kv.map((p) => haversineKm(centre, p)), KENDRA_SPREAD_QUANTILE));
    zones.set(key, { centre, radiusKm: Math.max(...radii) });
  }
  return zones;
}

/** Robust bounding box [minLat, minLng, maxLat, maxLng] per folded state name. */
export function stateBoxes(directory: readonly PlacedPoint[]): Map<string, readonly [number, number, number, number]> {
  const margin = STATE_MARGIN_KM / KM_PER_DEGREE;
  const out = new Map<string, readonly [number, number, number, number]>();
  for (const [state, pts] of group(directory, (p) => districtKey(p.state, ""))) {
    if (pts.length < MIN_STATE_POINTS) continue;
    const lats = pts.map((p) => p.lat);
    const lngs = pts.map((p) => p.lng);
    out.set(state, [quantile(lats, STATE_LOW_QUANTILE) - margin, quantile(lngs, STATE_LOW_QUANTILE) - margin, quantile(lats, STATE_HIGH_QUANTILE) + margin, quantile(lngs, STATE_HIGH_QUANTILE) + margin]);
  }
  return out;
}

/** Reason per Kendra (same order as the input); null means plausible. */
export function implausibleReasons(kendras: readonly PlacedPoint[], directory: readonly PlacedPoint[]): (ImplausibleReason | null)[] {
  const boxes = stateBoxes(directory);
  const zones = districtZones(kendras, directory);
  const pointKey = (p: Point): string => `${String(p.lat)},${String(p.lng)}`;
  const shared = new Set([...group(kendras, pointKey)].filter(([, v]) => v.length >= SHARED_POINT_MIN).map(([k]) => k));
  return kendras.map((k) => {
    const box = boxes.get(districtKey(k.state, ""));
    if (box !== undefined && (k.lat < box[MIN_LAT] || k.lng < box[MIN_LNG] || k.lat > box[MAX_LAT] || k.lng > box[MAX_LNG])) return "out-of-state";
    if (shared.has(pointKey(k))) return "shared-point";
    const zone = zones.get(districtKey(k.state, k.district));
    return zone !== undefined && haversineKm(zone.centre, k) > zone.radiusKm ? "out-of-district" : null;
  });
}
