/**
 * @file PIN code lookup (pure). Order: the India Post directory point ("pin"), then the
 * centroid of verified Kendras with exactly that PIN ("kendra-centroid"), and only then
 * a 4- or 3-digit prefix centroid ("prefix"), which is always flagged approximate so
 * the UI can say it could not locate the PIN precisely. Area names come from the
 * directory shard when the caller has it.
 */
import type { PinFile } from "./data";
import type { PinAreaEntry, PinAreaShard } from "./pin-directory";

/** How the lookup point was obtained, most to least precise. */
export type PinPrecision = "pin" | "kendra-centroid" | "prefix";

/** Lookup result: the point distances are measured from, how it was found, and names. */
export interface PinLookup {
  readonly pin: string;
  readonly lat: number;
  readonly lng: number;
  readonly precision: PinPrecision;
  /** True only for "prefix": the UI must say the PIN could not be located precisely. */
  readonly approximate: boolean;
  /** Post office or locality, from India Post; null when the PIN is not in the directory. */
  readonly areaName: string | null;
  readonly tehsil: string | null;
  readonly district: string | null;
  readonly state: string | null;
}

/** Former name of the lookup result, kept for existing callers. */
export type PinHit = PinLookup;

const PIN = /^[1-9]\d{5}$/u;
const P4 = 4;
const P3 = 3;
const NO_AREA: PinAreaEntry = ["", null, "", ""];

/** True for a well-formed Indian PIN code. */
export function isValidPin(pin: string): boolean {
  return PIN.test(pin.trim());
}

/** Point and precision for a PIN, or null when no source covers it. */
function locate(pins: PinFile, pin: string): { point: readonly [number, number]; precision: PinPrecision } | null {
  const fromDirectory = pins.dir?.[pin];
  if (fromDirectory !== undefined) {
    return { point: fromDirectory, precision: "pin" };
  }
  const fromKendras = pins.exact[pin];
  if (fromKendras !== undefined) {
    return { point: fromKendras, precision: "kendra-centroid" };
  }
  const fromPrefix = pins.p4[pin.slice(0, P4)] ?? pins.p3[pin.slice(0, P3)];
  return fromPrefix === undefined ? null : { point: fromPrefix, precision: "prefix" };
}

/** Empty strings from the shard become null. */
function orNull(value: string | null): string | null {
  return value === null || value === "" ? null : value;
}

/**
 * Look up a PIN. Returns null for a malformed PIN or one no source covers. Pass the
 * PIN's name shard (from public/data/pins/NN.json) to get area names.
 */
export function lookupPin(pins: PinFile, raw: string, shard?: PinAreaShard): PinLookup | null {
  const pin = raw.trim();
  if (!isValidPin(pin)) {
    return null;
  }
  const found = locate(pins, pin);
  if (found === null) {
    return null;
  }
  const [areaName, tehsil, district, state] = shard?.[pin] ?? NO_AREA;
  return {
    pin,
    lat: found.point[0],
    lng: found.point[1],
    precision: found.precision,
    approximate: found.precision === "prefix",
    areaName: orNull(areaName),
    tehsil: orNull(tehsil),
    district: orNull(district),
    state: orNull(state),
  };
}

/** "175037: Cholthra, Sarkaghat, Mandi"; repeated names are shown once; just the PIN without names. */
export function formatPinArea(lookup: Pick<PinLookup, "pin" | "areaName" | "tehsil" | "district">): string {
  const parts: string[] = [];
  for (const part of [lookup.areaName, lookup.tehsil, lookup.district]) {
    if (part !== null && !parts.some((p) => p.toLowerCase() === part.toLowerCase())) {
      parts.push(part);
    }
  }
  return parts.length === 0 ? lookup.pin : `${lookup.pin}: ${parts.join(", ")}`;
}
