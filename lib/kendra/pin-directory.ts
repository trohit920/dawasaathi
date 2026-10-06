/**
 * @file PIN directory build format (pure): turns validated PIN snapshot records into the
 * compact files the browser loads. pins.json gains `dir` (PIN to lat and lng from the
 * India Post directory); names live in public/data/pins/NN.json shards (NN is the
 * 2-digit PIN prefix) so a lookup loads only one small file.
 */

/** One record of a PIN snapshot (written by the Python pipeline). */
export interface PinDirectoryRecord {
  readonly pin: string;
  readonly areaName: string;
  readonly tehsil: string | null;
  readonly district: string;
  readonly state: string;
  readonly lat: number | null;
  readonly lng: number | null;
  readonly flags: readonly string[];
}

/** Names for one PIN: [post office or locality, tehsil or block, district, state]. */
export type PinAreaEntry = readonly [areaName: string, tehsil: string | null, district: string, state: string];

/** One shard file: names keyed by PIN, for PINs sharing a 2-digit prefix. */
export type PinAreaShard = Readonly<Record<string, PinAreaEntry>>;

/** Length of the PIN prefix used to shard the name files. */
export const PIN_SHARD_PREFIX_LENGTH = 2;
const COORD_DECIMALS = 4;
const PIN = /^[1-9]\d{5}$/u;

/** Shard key of a PIN (its first two digits). */
export function shardKey(pin: string): string {
  return pin.slice(0, PIN_SHARD_PREFIX_LENGTH);
}

/** Round a coordinate for compact storage (about 11 m). */
function round(value: number): number {
  return Number(value.toFixed(COORD_DECIMALS));
}

/** Directory coordinates (trusted points only) and per-prefix name shards. */
export function buildPinArtifacts(records: readonly PinDirectoryRecord[]): { dir: Record<string, [number, number]>; shards: Map<string, Record<string, PinAreaEntry>> } {
  const dir: Record<string, [number, number]> = {};
  const shards = new Map<string, Record<string, PinAreaEntry>>();
  for (const record of [...records].filter((r) => PIN.test(r.pin)).sort((a, b) => (a.pin < b.pin ? -1 : 1))) {
    if (record.lat !== null && record.lng !== null) {
      dir[record.pin] = [round(record.lat), round(record.lng)];
    }
    const shard = shards.get(shardKey(record.pin)) ?? {};
    shard[record.pin] = [record.areaName, record.tehsil, record.district, record.state];
    shards.set(shardKey(record.pin), shard);
  }
  return { dir, shards };
}
