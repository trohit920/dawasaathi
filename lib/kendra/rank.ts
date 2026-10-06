/**
 * @file Kendra lookup types and pure ranking (contract: .dev/contracts/kendra-lookup.md).
 * Distances are straight-line haversine kilometres from the lookup point, never road
 * distances. Only verified Kendras are ranked or given a distance and directions;
 * unverified and weak-address Kendras are listed separately without either.
 */
import { displayAddress, type UnrankedDetail } from "./data";
import { haversineKm, nearest } from "./geo";
import type { PinLookup } from "./pin";
import type { ShardRow } from "./shards";

/** How the lookup point was obtained. "prefix" means the UI must say the PIN could not be located precisely. */
export type LookupPrecision = "pin" | "kendra-centroid" | "prefix" | "geolocation";

/** The point distances are measured from, with the area names when known. */
export interface LookupPoint {
  readonly lat: number;
  readonly lng: number;
  readonly precision: LookupPrecision;
  readonly pin: string | null;
  readonly areaName: string | null;
  readonly tehsil: string | null;
  readonly district: string | null;
  readonly state: string | null;
}

/** Whether a Kendra's map position can be trusted. */
export type LocationStatus = "verified" | "unverified" | "weak-address";

/** One Kendra for display. distanceKm and directionsUrl are null unless verified. */
export interface KendraResult {
  readonly storeCode: string;
  readonly address: string;
  readonly district: string;
  readonly state: string;
  readonly pin: string;
  readonly locationStatus: LocationStatus;
  /** Straight-line kilometres from the lookup point; label it "about X km (straight line)". */
  readonly distanceKm: number | null;
  readonly directionsUrl: string | null;
  readonly possiblyClosed: boolean;
  /** Business phone, only from a PMBI-approved source; always null in shipped data. */
  readonly businessPhone: string | null;
}

/** Bytes loaded so far for this lookup; totalBytes is null when a size is unknown. */
export interface LookupProgress {
  readonly loadedBytes: number;
  readonly totalBytes: number | null;
}

/** Result of a lookup. A network or parse failure is always "load-failed", never "empty". */
export type LookupOutcome =
  | { readonly kind: "ok"; readonly point: LookupPoint; readonly nearest: readonly KendraResult[]; readonly unverifiedInArea: readonly KendraResult[] }
  | { readonly kind: "pin-invalid" }
  | { readonly kind: "pin-unknown" }
  | { readonly kind: "empty"; readonly point: LookupPoint; readonly unverifiedInArea: readonly KendraResult[] }
  | { readonly kind: "load-failed"; readonly retryable: true };

/** How many Kendras a lookup ranks. */
export const NEAREST_COUNT = 5;
/** Verified Kendras farther than this straight-line distance are not offered (km); beyond it a "nearest" shop is no help. */
export const MAX_RADIUS_KM = 100;
const DIRECTIONS_BASE = "https://www.google.com/maps/dir/?api=1&destination=";

/** Google Maps directions link to a point (opens the user's maps app on Android). */
export function directionsUrl(lat: number, lng: number): string {
  return `${DIRECTIONS_BASE}${String(lat)},${String(lng)}`;
}

/** Lookup point for a PIN lookup result. */
export function pointFromPin(hit: PinLookup): LookupPoint {
  return { lat: hit.lat, lng: hit.lng, precision: hit.precision, pin: hit.pin, areaName: hit.areaName, tehsil: hit.tehsil, district: hit.district, state: hit.state };
}

/** Lookup point for the device's location. */
export function pointFromCoords(lat: number, lng: number): LookupPoint {
  return { lat, lng, precision: "geolocation", pin: null, areaName: null, tehsil: null, district: null, state: null };
}

/** Up to n shard rows within maxKm of the point, nearest first, with their distance. */
export function nearestRows(point: LookupPoint, rows: readonly ShardRow[], n: number = NEAREST_COUNT, maxKm: number = MAX_RADIUS_KM): { row: ShardRow; distanceKm: number }[] {
  return nearest(point, rows.map((row) => ({ lat: row[0], lng: row[1], row })), n)
    .filter((p) => p.distanceKm <= maxKm)
    .map((p) => ({ row: p.row, distanceKm: p.distanceKm }));
}

/** Display result for a verified, ranked Kendra (the address is already display-normalised). */
export function verifiedResult(row: ShardRow, point: LookupPoint): KendraResult {
  const [lat, lng, storeCode, address, district, state, pin] = row;
  return { storeCode, address, district, state, pin, locationStatus: "verified", distanceKm: haversineKm(point, { lat, lng }), directionsUrl: directionsUrl(lat, lng), possiblyClosed: false, businessPhone: null };
}

/** Display result for an unranked Kendra: no distance, no directions. */
export function unrankedResult(detail: UnrankedDetail): KendraResult {
  return { storeCode: detail.code, address: displayAddress(detail), district: detail.district, state: detail.state, pin: detail.pin, locationStatus: detail.status, distanceKm: null, directionsUrl: null, possiblyClosed: detail.possiblyClosed === true, businessPhone: null };
}

/** "ok" with the ranked list, or "empty" (still carrying the area's unranked Kendras) when no verified Kendra is within the radius. */
export function outcomeFor(point: LookupPoint, ranked: readonly KendraResult[], unranked: readonly KendraResult[]): LookupOutcome {
  return ranked.length === 0 ? { kind: "empty", point, unverifiedInArea: unranked } : { kind: "ok", point, nearest: ranked, unverifiedInArea: unranked };
}
