/**
 * @file Compact Kendra data format shared by the build script and the browser (pure).
 * index.json holds [lat, lng, stateId, localIndex] per Kendra; states/<id>.json holds
 * display details; pins.json holds directory points and Kendra centroids per PIN, with
 * 4- and 3-digit prefix fallbacks.
 */

import { districtKey } from "./district-check";
import { haversineKm } from "./geo";
import { DISTRICT_FLOOR_KM, type ImplausibleReason, implausibleReasons } from "./plausibility";

/** Directory facts for one PIN (point null when withheld). */
export interface PinFacts {
  readonly lat: number | null;
  readonly lng: number | null;
  readonly district: string;
  readonly state: string;
}

/** One row of the compact index. */
export type IndexRow = readonly [lat: number, lng: number, stateId: number, local: number];

/** Display details of one Kendra (no contact fields exist anywhere in the data). */
export interface KendraDetail {
  readonly code: string;
  readonly address: string;
  readonly district: string;
  readonly state: string;
  readonly pin: string;
}

/** Why a Kendra is listed without a distance: map position looks wrong, or the address is too weak to find it. */
export type UnrankedReason = "unverified" | "weak-address";

/** An entry of unverified.json: display details plus why it is not ranked. */
export interface UnrankedDetail extends KendraDetail {
  readonly status: UnrankedReason;
  /** True when the Kendra is missing from the newest official list (it was in the previous one). */
  readonly possiblyClosed?: boolean;
}

/** index.json document. */
export interface KendraIndexFile {
  readonly fetched_at_utc: string;
  readonly source_url: string;
  readonly count: number;
  readonly rows: readonly IndexRow[];
}

/** pins.json document: directory points and Kendra centroids keyed by PIN and prefixes. */
export interface PinFile {
  /** India Post directory point per PIN; absent when no PIN snapshot was built. */
  readonly dir?: Readonly<Record<string, readonly [number, number]>>;
  /** Centroid of verified Kendras with exactly this PIN. */
  readonly exact: Readonly<Record<string, readonly [number, number]>>;
  readonly p4: Readonly<Record<string, readonly [number, number]>>;
  readonly p3: Readonly<Record<string, readonly [number, number]>>;
}

/** Validated Kendra source row (from the snapshot). */
export interface SourceKendra {
  readonly storeCode: string;
  readonly pinCode: string;
  readonly pinValid: boolean;
  readonly stateId: number;
  readonly stateName: string;
  readonly districtName: string;
  readonly kendraAddress: string;
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly coordStatus: string;
}

const COORD_DECIMALS = 4;
const PIN_PREFIX_LONG = 4;
const PIN_PREFIX_SHORT = 3;
const SCRUB_MARKER = "[contact removed]";
/** Fewer letters or digits than this, after scrubbing, makes an address too weak to find the shop. */
export const MIN_ADDRESS_ALNUM = 4;
const ALNUM = /[\p{L}\p{N}]/gu;

/** Cyrillic and Greek letters that look like Latin ones (display-only fix for mixed-script source text). */
const CONFUSABLES: Readonly<Record<string, string>> = {
  "\u0410": "A", "\u0412": "B", "\u0415": "E", "\u041a": "K", "\u041c": "M", "\u041d": "H", "\u041e": "O", "\u0420": "P", "\u0421": "C", "\u0422": "T", "\u0425": "X", "\u0405": "S", "\u0406": "I", "\u0408": "J",
  "\u0430": "a", "\u0432": "b", "\u0435": "e", "\u043a": "k", "\u043c": "m", "\u043d": "h", "\u043e": "o", "\u0440": "p", "\u0441": "c", "\u0442": "t", "\u0443": "y", "\u0445": "x", "\u0455": "s", "\u0456": "i", "\u0458": "j",
  "\u0391": "A", "\u0392": "B", "\u0395": "E", "\u0396": "Z", "\u0397": "H", "\u0399": "I", "\u039a": "K", "\u039c": "M", "\u039d": "N", "\u039f": "O", "\u03a1": "P", "\u03a4": "T", "\u03a5": "Y", "\u03a7": "X",
  "\u03b1": "a", "\u03b5": "e", "\u03b7": "n", "\u03b9": "i", "\u03ba": "k", "\u03bd": "v", "\u03bf": "o", "\u03c1": "p", "\u03c4": "t", "\u03c5": "u", "\u03c7": "x",
};
const CONFUSABLE_RE = new RegExp(`[${Object.keys(CONFUSABLES).join("")}]`, "gu");
const LATIN_LETTER = /\p{Script=Latin}/u;

/** Replace look-alike Cyrillic/Greek letters with Latin ones when the text is Latin-script (display only). */
export function normaliseMixedScript(text: string): string {
  return LATIN_LETTER.test(text) ? text.replace(CONFUSABLE_RE, (ch) => CONFUSABLES[ch] ?? ch) : text;
}

/** Address to show: the source address, or district and PIN when it was fully scrubbed or empty. */
export function displayAddress(detail: KendraDetail): string {
  const cleaned = detail.address.replaceAll(SCRUB_MARKER, "").replace(/^[\s,.;-]+|[\s,.;-]+$/gu, "").trim();
  return cleaned === "" ? [detail.district, detail.state, detail.pin].filter((p) => p !== "").join(", ") : normaliseMixedScript(detail.address);
}

/** True when the address, without scrub markers, has too few letters or digits to find the shop. */
export function isWeakAddress(address: string): boolean {
  return (address.replaceAll(SCRUB_MARKER, "").match(ALNUM) ?? []).length < MIN_ADDRESS_ALNUM;
}

/** Round a coordinate for compact storage (about 11 m). */
function round(value: number): number {
  return Number(value.toFixed(COORD_DECIMALS));
}

/** Rows with usable coordinates. */
type Located = SourceKendra & { readonly latitude: number; readonly longitude: number };

/** Per-key coordinate sums: [latSum, lngSum, count]. */
type Sums = Record<"exact" | "p4" | "p3", Map<string, [number, number, number]>>;

/** PIN, 4-digit and 3-digit prefix centroids of the given rows. */
export function pinCentroids(rows: readonly Located[]): PinFile {
  const sums: Sums = { exact: new Map(), p4: new Map(), p3: new Map() };
  for (const row of rows.filter((r) => r.pinValid)) {
    const keys: ["exact" | "p4" | "p3", string][] = [["exact", row.pinCode], ["p4", row.pinCode.slice(0, PIN_PREFIX_LONG)], ["p3", row.pinCode.slice(0, PIN_PREFIX_SHORT)]];
    for (const [table, key] of keys) {
      const [latSum, lngSum, count] = sums[table].get(key) ?? [0, 0, 0];
      sums[table].set(key, [latSum + row.latitude, lngSum + row.longitude, count + 1]);
    }
  }
  const centroids = (m: Map<string, [number, number, number]>): Record<string, [number, number]> =>
    Object.fromEntries([...m.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, [la, ln, n]]) => [k, [round(la / n), round(ln / n)]]));
  return { exact: centroids(sums.exact), p4: centroids(sums.p4), p3: centroids(sums.p3) };
}

/** Display detail for a row. */
function detailOf(row: SourceKendra): KendraDetail {
  return { code: row.storeCode, address: row.kendraAddress, district: row.districtName, state: row.stateName, pin: row.pinCode };
}

/** Why each row is not ranked: a position check failure, a weak address, or no usable position. */
export type RowStatus = { readonly ranked: true } | { readonly ranked: false; readonly status: UnrankedReason; readonly reason: ImplausibleReason | "weak-address" | "no-position" };

/** Status per row (same order as the input). */
export function rowStatuses(rows: readonly SourceKendra[], directory: ReadonlyMap<string, PinFacts> = new Map()): RowStatus[] {
  const checkable = rows.map((r, i) => ({ r, i })).filter(({ r }) => r.coordStatus === "valid" && r.latitude !== null && r.longitude !== null);
  const points = [...directory.values()].flatMap((f) => (f.lat === null || f.lng === null ? [] : [{ lat: f.lat, lng: f.lng, state: f.state, district: f.district }]));
  const reasons = implausibleReasons(checkable.map(({ r }) => ({ lat: r.latitude ?? 0, lng: r.longitude ?? 0, state: r.stateName, district: r.districtName })), points);
  const byRow = new Map(checkable.map(({ i }, j) => [i, reasons[j] ?? null] as const));
  return rows.map((r, i): RowStatus => {
    if (r.coordStatus !== "valid" || r.latitude === null || r.longitude === null) return { ranked: false, status: "unverified", reason: "no-position" };
    const reason = byRow.get(i) ?? null;
    if (reason !== null) return { ranked: false, status: "unverified", reason };
    return isWeakAddress(r.kendraAddress) ? { ranked: false, status: "weak-address", reason: "weak-address" } : { ranked: true };
  });
}

/**
 * True when a ranked Kendra may stand for its PIN's location: the source PIN is often
 * wrong while the point is right (fix-11), so a Kendra counts toward its PIN's centroid
 * only when it lies within DISTRICT_FLOOR_KM of the PIN's directory point, or, when that
 * point is unknown, when its district matches the PIN's directory district.
 */
function supportsPinCentroid(row: Located, directory: ReadonlyMap<string, PinFacts>): boolean {
  const facts = directory.get(row.pinCode);
  if (facts === undefined) return true;
  if (facts.lat !== null && facts.lng !== null) return haversineKm({ lat: row.latitude, lng: row.longitude }, { lat: facts.lat, lng: facts.lng }) <= DISTRICT_FLOOR_KM;
  return districtKey(facts.state, facts.district) === districtKey(row.stateName, row.districtName);
}

/**
 * Build the nearest-search index, per-state details, PIN centroids and the unranked
 * list. Kendras whose position fails a plausibility check (lib/kendra/plausibility.ts,
 * using the PIN directory when given), with too weak an address, or with no usable
 * position are excluded from the index (never ranked or given a distance) and listed by
 * PIN with the reason.
 */
export function buildKendraData(rows: readonly SourceKendra[], directory: ReadonlyMap<string, PinFacts> = new Map()): { index: IndexRow[]; states: Map<number, KendraDetail[]>; pins: PinFile; unverified: Record<string, UnrankedDetail[]>; statuses: RowStatus[] } {
  const statuses = rowStatuses(rows, directory);
  const verified = rows.filter((r, i): r is Located => statuses[i]?.ranked === true);
  const states = new Map<number, KendraDetail[]>();
  const index: IndexRow[] = [];
  for (const row of verified) {
    const list = states.get(row.stateId) ?? [];
    index.push([round(row.latitude), round(row.longitude), row.stateId, list.length]);
    list.push(detailOf(row));
    states.set(row.stateId, list);
  }
  const unverified: Record<string, UnrankedDetail[]> = {};
  rows.forEach((row, i) => {
    const s = statuses[i];
    if (s !== undefined && !s.ranked) unverified[row.pinCode] = [...(unverified[row.pinCode] ?? []), { ...detailOf(row), status: s.status }];
  });
  return { index, states, pins: pinCentroids(verified.filter((r) => supportsPinCentroid(r, directory))), unverified, statuses };
}
