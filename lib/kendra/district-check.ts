/**
 * @file Cross-source district check (pure). India Post coordinates are sometimes wrong
 * for a whole district (for example most UP Pratapgarh offices sit in Chhattisgarh), which
 * no within-directory median can detect. The PMBI Kendra list is an independent source:
 * when the median of a district's directory PIN points is more than DISTRICT_DISAGREE_KM
 * from the median of the same district's Kendras, the directory points of that district
 * are distrusted. Each point is also checked on its own: one farther than
 * max(POINT_FLOOR_KM, POINT_SPREAD_FACTOR x the district's median point distance) from
 * its district's Kendra median is distrusted even when the district passes on average.
 * Lookups for distrusted points fall back to the exact-PIN Kendra centroid, else to a
 * flagged prefix ("We could not locate this PIN precisely"); never presented as precise.
 */
import { haversineKm, type Point } from "./geo";

/** Median distance between the two sources above which a district's directory points are distrusted (km). */
export const DISTRICT_DISAGREE_KM = 50;
/** Directory PIN points a district needs before it is compared. */
export const MIN_DIRECTORY_PINS = 5;
/** Kendras a district needs before it is compared. */
export const MIN_DISTRICT_KENDRAS = 3;
const HALF = 0.5;
/** Divisor that tells odd-length lists from even-length ones. */
const PAIR = 2;

/** A located item with its district. */
export interface DistrictPoint extends Point {
  readonly state: string;
  readonly district: string;
}

/** Floor of the per-point radius around the district's Kendra median (km). */
export const POINT_FLOOR_KM = 60;
/** Per-point radius as a multiple of the district's median point distance. */
export const POINT_SPREAD_FACTOR = 3;

/** A directory PIN point. */
export interface DirectoryPoint extends DistrictPoint {
  readonly pin: string;
}

/** A district whose directory points disagree with its Kendras. */
export interface DistrictDisagreement {
  readonly key: string;
  readonly distanceKm: number;
  readonly directoryPins: number;
  readonly kendras: number;
}

/** Result of the cross-check. */
export interface DistrictCheck {
  readonly districts: readonly DistrictDisagreement[];
  /** PIN to its distance from the district's Kendra median, for every distrusted point. */
  readonly points: ReadonlyMap<string, number>;
}

/** PINs sharing one exact directory point that marks it as a placeholder (district HQ), not the PIN. */
export const PLACEHOLDER_MIN_PINS = 3;
/** Coordinate precision used to compare points (about 11 m), as stored in the app files. */
const POINT_DECIMALS = 4;

/** Directory points shared across PINs: PINs on a point used by 3 or more PINs, and the count of points shared by exactly 2. */
export function sharedDirectoryPoints(points: readonly { readonly pin: string; readonly lat: number; readonly lng: number }[]): { readonly placeholderPins: ReadonlySet<string>; readonly placeholderPoints: number; readonly pairPoints: number } {
  const byPoint = new Map<string, Set<string>>();
  for (const p of points) {
    const key = `${p.lat.toFixed(POINT_DECIMALS)},${p.lng.toFixed(POINT_DECIMALS)}`;
    byPoint.set(key, (byPoint.get(key) ?? new Set()).add(p.pin));
  }
  const placeholders = [...byPoint.values()].filter((pins) => pins.size >= PLACEHOLDER_MIN_PINS);
  return { placeholderPins: new Set(placeholders.flatMap((pins) => [...pins])), placeholderPoints: placeholders.length, pairPoints: [...byPoint.values()].filter((pins) => pins.size === PLACEHOLDER_MIN_PINS - 1).length };
}

/** Comparable key: state and district, lower-case letters and digits only. */
export function districtKey(state: string, district: string): string {
  const fold = (s: string): string => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  return `${fold(state)}|${fold(district)}`;
}

/** Median of a non-empty list. */
function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length * HALF);
  return sorted.length % PAIR === 1 ? (sorted[mid] ?? 0) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) * HALF;
}

/** Points grouped by district key. */
function byDistrict(points: readonly DistrictPoint[]): Map<string, Point[]> {
  const groups = new Map<string, Point[]>();
  for (const p of points) {
    const key = districtKey(p.state, p.district);
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  return groups;
}

/** Median point. */
function medianPoint(points: readonly Point[]): Point {
  return { lat: median(points.map((p) => p.lat)), lng: median(points.map((p) => p.lng)) };
}

/** Distrusted districts and points (districts sorted by distance, largest first). */
export function checkDirectory(directory: readonly DirectoryPoint[], kendras: readonly DistrictPoint[]): DistrictCheck {
  const kendraGroups = byDistrict(kendras);
  const kendraCentres = new Map([...kendraGroups].filter(([, pts]) => pts.length >= MIN_DISTRICT_KENDRAS).map(([key, pts]) => [key, medianPoint(pts)] as const));
  const groups = new Map<string, DirectoryPoint[]>();
  for (const p of directory) groups.set(districtKey(p.state, p.district), [...(groups.get(districtKey(p.state, p.district)) ?? []), p]);
  const districts: DistrictDisagreement[] = [];
  const points = new Map<string, number>();
  for (const [key, pins] of groups) {
    const centre = kendraCentres.get(key);
    if (centre === undefined || pins.length < MIN_DIRECTORY_PINS) continue;
    const distanceKm = haversineKm(medianPoint(pins), centre);
    const spread = pins.map((p) => haversineKm(p, centre));
    const radius = Math.max(POINT_FLOOR_KM, POINT_SPREAD_FACTOR * median(spread));
    const wholeDistrict = distanceKm > DISTRICT_DISAGREE_KM;
    if (wholeDistrict) districts.push({ key, distanceKm, directoryPins: pins.length, kendras: kendraGroups.get(key)?.length ?? 0 });
    pins.forEach((p, i) => { const d = spread[i] ?? 0; if (wholeDistrict || d > radius) points.set(p.pin, d); });
  }
  return { districts: districts.sort((a, b) => b.distanceKm - a.distanceKm), points };
}
