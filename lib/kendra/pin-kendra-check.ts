/**
 * @file PIN point against the PIN's own Kendras (pure, fix-11b). When a PIN has ranked
 * Kendras that list it and sit in the PIN's directory district, their median is
 * independent evidence of where the PIN is. If the India Post point is more than
 * PIN_KENDRA_DISAGREE_KM from that median, the India Post point is distrusted and the
 * PIN uses the Kendra median ("kendra-centroid").
 *
 * Why 15 km: a PIN's delivery area is typically 5 to 10 km in radius, so its own Kendras
 * lie within about that of a correct point. 15 km is about 1.5 to 3 times that radius,
 * and it is below every residual error the tester measured (20 to 38 km). The district
 * match guards against a single Kendra whose PIN is wrong in the source.
 */
import { districtKey } from "./district-check";
import { haversineKm, type Point } from "./geo";

/** Distance between the India Post point and the PIN's own Kendras above which the point is distrusted (km). */
export const PIN_KENDRA_DISAGREE_KM = 15;
const HALF = 0.5;
/** Divisor that tells odd-length lists from even-length ones. */
const PAIR = 2;
const COORD_DECIMALS = 4;

/** A ranked Kendra as the check sees it. */
export interface RankedKendra extends Point {
  readonly pin: string;
  readonly state: string;
  readonly district: string;
}

/** A directory PIN with its point. */
export interface DirectoryPin extends Point {
  readonly pin: string;
  readonly state: string;
  readonly district: string;
}

/** Median of a non-empty list. */
function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length * HALF);
  return sorted.length % PAIR === 1 ? (sorted[mid] ?? 0) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) * HALF;
}

/** PINs whose India Post point disagrees with their own Kendras, with the Kendra median to use instead. */
export function pinsOverruledByKendras(directory: readonly DirectoryPin[], kendras: readonly RankedKendra[]): Map<string, readonly [number, number]> {
  const byPin = new Map<string, RankedKendra[]>();
  for (const k of kendras) byPin.set(k.pin, [...(byPin.get(k.pin) ?? []), k]);
  const out = new Map<string, readonly [number, number]>();
  for (const d of directory) {
    const own = (byPin.get(d.pin) ?? []).filter((k) => districtKey(k.state, k.district) === districtKey(d.state, d.district));
    if (own.length === 0) continue;
    const centre = { lat: median(own.map((k) => k.lat)), lng: median(own.map((k) => k.lng)) };
    if (haversineKm(d, centre) > PIN_KENDRA_DISAGREE_KM) out.set(d.pin, [Number(centre.lat.toFixed(COORD_DECIMALS)), Number(centre.lng.toFixed(COORD_DECIMALS))]);
  }
  return out;
}
