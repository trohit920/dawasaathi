/**
 * @file Sharded Kendra and PIN files (pure, fix-10 b1). A lookup loads a small manifest,
 * the one PIN shard for its 2-digit PIN prefix, and only the Kendra shards whose bounding
 * box comes within MAX_RADIUS_KM of the lookup point, instead of the whole index.
 * Kendra shards are keyed by the Kendra's own PIN prefix; each shard's box covers its
 * rows' real positions, so a search over the boxes near the point is exact.
 */
import { displayAddress, type KendraDetail, type PinFile, type UnrankedDetail } from "./data";
import { haversineKm, type Point } from "./geo";
import { type PinAreaShard, shardKey } from "./pin-directory";

/** One ranked Kendra in a shard: [lat, lng, storeCode, display address, district, state, pin]. */
export type ShardRow = readonly [lat: number, lng: number, code: string, address: string, district: string, state: string, pin: string];

/** Bounding box [minLat, minLng, maxLat, maxLng]. */
export type Bbox = readonly [number, number, number, number];

/** manifest.json: provenance, counts and one box per Kendra shard. */
export interface KendraManifest {
  readonly version: typeof MANIFEST_VERSION;
  readonly fetched_at_utc: string;
  readonly source_url: string;
  readonly count: number;
  readonly unverified_count: number;
  readonly shards: Readonly<Record<string, { readonly bbox: Bbox; readonly count: number }>>;
}

/** One PIN in a PIN shard: names, directory point and Kendra centroid (nulls when unknown). */
export type PinShardEntry = readonly [areaName: string | null, tehsil: string | null, district: string | null, state: string | null, dirLat: number | null, dirLng: number | null, kendraLat: number | null, kendraLng: number | null];

/** pins/NN.json in the sharded layout. */
export interface PinShard {
  readonly pins: Readonly<Record<string, PinShardEntry>>;
  readonly p4: Readonly<Record<string, readonly [number, number]>>;
  readonly p3: Readonly<Record<string, readonly [number, number]>>;
  readonly unranked: Readonly<Record<string, readonly UnrankedDetail[]>>;
}

/** Layout version of manifest.json (1 was the single index.json). */
export const MANIFEST_VERSION = 2;
/** Margin added to the radius when testing boxes (km), covering the lat/lng clamp approximation. */
export const BOX_MARGIN_KM = 5;
const LAT = 0;
const LNG = 1;
const MAX_LAT = 2;
const MAX_LNG = 3;

/** Distance from a point to the nearest point of a box (0 inside). */
export function distanceToBoxKm(point: Point, box: Bbox): number {
  const lat = Math.min(Math.max(point.lat, box[LAT]), box[MAX_LAT]);
  const lng = Math.min(Math.max(point.lng, box[LNG]), box[MAX_LNG]);
  return haversineKm(point, { lat, lng });
}

/** Keys of the Kendra shards that may hold a Kendra within radiusKm of the point. */
export function shardsNear(manifest: KendraManifest, point: Point, radiusKm: number): string[] {
  return Object.entries(manifest.shards).filter(([, s]) => distanceToBoxKm(point, s.bbox) <= radiusKm + BOX_MARGIN_KM).map(([key]) => key).sort();
}

/** Ranked Kendras grouped into shards, with boxes. */
export function buildKendraShards(ranked: readonly { readonly lat: number; readonly lng: number; readonly detail: KendraDetail }[]): { shards: Map<string, ShardRow[]>; boxes: Record<string, { bbox: Bbox; count: number }> } {
  const shards = new Map<string, ShardRow[]>();
  for (const { lat, lng, detail } of ranked) {
    const key = shardKey(detail.pin);
    shards.set(key, [...(shards.get(key) ?? []), [lat, lng, detail.code, displayAddress(detail), detail.district, detail.state, detail.pin]]);
  }
  const boxes: Record<string, { bbox: Bbox; count: number }> = {};
  for (const [key, rows] of [...shards].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const lats = rows.map((r) => r[0]);
    const lngs = rows.map((r) => r[1]);
    boxes[key] = { bbox: [Math.min(...lats), Math.min(...lngs), Math.max(...lats), Math.max(...lngs)], count: rows.length };
  }
  return { shards, boxes };
}

/** PIN shards: names, directory points, Kendra centroids, prefix centroids and unranked Kendras per 2-digit prefix. */
export function buildPinShards(pins: PinFile, areas: ReadonlyMap<string, PinAreaShard>, unranked: Readonly<Record<string, readonly UnrankedDetail[]>>): Map<string, PinShard> {
  const keys = new Set([...Object.keys(pins.dir ?? {}), ...Object.keys(pins.exact), ...Object.keys(unranked), ...[...areas.values()].flatMap((a) => Object.keys(a))].filter((p) => /^[1-9]\d{5}$/u.test(p)));
  const out = new Map<string, { pins: Record<string, PinShardEntry>; p4: Record<string, readonly [number, number]>; p3: Record<string, readonly [number, number]>; unranked: Record<string, readonly UnrankedDetail[]> }>();
  const shardFor = (key: string): { pins: Record<string, PinShardEntry>; p4: Record<string, readonly [number, number]>; p3: Record<string, readonly [number, number]>; unranked: Record<string, readonly UnrankedDetail[]> } => {
    const existing = out.get(key) ?? { pins: {}, p4: {}, p3: {}, unranked: {} };
    out.set(key, existing);
    return existing;
  };
  for (const pin of [...keys].sort()) {
    const area = areas.get(shardKey(pin))?.[pin];
    const dir = pins.dir?.[pin];
    const exact = pins.exact[pin];
    const shard = shardFor(shardKey(pin));
    const [areaName, tehsil, district, state] = area ?? [null, null, null, null];
    shard.pins[pin] = [areaName, tehsil, district, state, dir?.[0] ?? null, dir?.[1] ?? null, exact?.[0] ?? null, exact?.[1] ?? null];
    const list = unranked[pin];
    if (list !== undefined) shard.unranked[pin] = list;
  }
  for (const [p4, point] of Object.entries(pins.p4)) shardFor(shardKey(p4)).p4[p4] = point;
  for (const [p3, point] of Object.entries(pins.p3)) shardFor(shardKey(p3)).p3[p3] = point;
  return out;
}

/** The PinFile and name shard view of one PIN shard, for lookupPin. */
export function pinFileOf(shard: PinShard): { pins: PinFile; areas: PinAreaShard } {
  const dir: Record<string, [number, number]> = {};
  const exact: Record<string, [number, number]> = {};
  const areas: Record<string, readonly [string, string | null, string, string]> = {};
  for (const [pin, [area, tehsil, district, state, dLat, dLng, kLat, kLng]] of Object.entries(shard.pins)) {
    if (dLat !== null && dLng !== null) dir[pin] = [dLat, dLng];
    if (kLat !== null && kLng !== null) exact[pin] = [kLat, kLng];
    if (area !== null) areas[pin] = [area, tehsil, district ?? "", state ?? ""];
  }
  return { pins: { dir, exact, p4: shard.p4, p3: shard.p3 }, areas };
}
