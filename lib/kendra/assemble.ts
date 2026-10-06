/**
 * @file Composes every Kendra and PIN output from the two snapshots (pure; the build
 * script only writes files). Steps: cross-check India Post points against Kendra
 * positions (district-wide and per point) and withhold distrusted points; check every
 * Kendra's position against its PIN cluster, district and PIN point; then build the
 * legacy files (index, pins, states, unverified), the sharded layout (manifest, Kendra
 * shards, PIN shards) and the build report.
 */
import { kendraBuildReport, type KendraBuildReport } from "./build-report";
import { buildKendraData, type IndexRow, type KendraDetail, type PinFacts, type PinFile, type SourceKendra, type UnrankedDetail } from "./data";
import { checkDirectory, type DistrictCheck, sharedDirectoryPoints } from "./district-check";
import { pinsOverruledByKendras } from "./pin-kendra-check";
import { buildPinArtifacts, type PinAreaEntry, type PinDirectoryRecord } from "./pin-directory";
import { buildKendraShards, buildPinShards, type KendraManifest, MANIFEST_VERSION, type PinShard, type ShardRow } from "./shards";

/** Everything the build writes. */
export interface AssembledData {
  readonly index: IndexRow[];
  readonly states: Map<number, KendraDetail[]>;
  readonly pins: PinFile;
  readonly unverified: Record<string, UnrankedDetail[]>;
  readonly manifest: KendraManifest;
  readonly kendraShards: Map<string, ShardRow[]>;
  readonly pinShards: Map<string, PinShard>;
  readonly report: KendraBuildReport & { readonly sharedDirectoryPoints: SharedPointCounts; readonly overruledByOwnKendras: readonly string[]; readonly vanished: readonly string[] };
  readonly located: number;
}

/** Provenance of the Kendra snapshot. */
export interface KendraSource {
  readonly rows: readonly SourceKendra[];
  /** Rows of the previous snapshot, to find Kendras that vanished (a1); empty when none. */
  readonly previousRows?: readonly SourceKendra[];
  readonly sourceUrl: string;
  readonly fetchedAtUtc: string;
}

/** Counts of directory points shared across PINs (fix-11 R7-C1). */
export interface SharedPointCounts {
  readonly placeholderPins: number;
  readonly placeholderPoints: number;
  readonly pairPoints: number;
}

/** Withhold a record's point, keeping its names, with a flag saying why. */
function withhold(r: PinDirectoryRecord, flag: string): PinDirectoryRecord {
  return { ...r, lat: null, lng: null, flags: [...r.flags, flag] };
}

/**
 * Directory records with untrusted points withheld (names kept): points shared by 3 or
 * more PINs (district-HQ placeholders) first, then points failing the Kendra cross-check.
 */
function withholdDistrusted(records: readonly PinDirectoryRecord[], rows: readonly SourceKendra[]): { records: PinDirectoryRecord[]; check: DistrictCheck; shared: SharedPointCounts } {
  const located = (rs: readonly PinDirectoryRecord[]): { pin: string; lat: number; lng: number; state: string; district: string }[] => rs.flatMap((r) => (r.lat !== null && r.lng !== null ? [{ pin: r.pin, lat: r.lat, lng: r.lng, state: r.state, district: r.district }] : []));
  const shared = sharedDirectoryPoints(located(records));
  const unshared = records.map((r) => (shared.placeholderPins.has(r.pin) ? withhold(r, "shared_placeholder_point") : r));
  const kendras = rows.flatMap((r) => (r.coordStatus === "valid" && r.latitude !== null && r.longitude !== null ? [{ lat: r.latitude, lng: r.longitude, state: r.stateName, district: r.districtName }] : []));
  const check = checkDirectory(located(unshared), kendras);
  const cleaned = unshared.map((r) => (check.points.has(r.pin) ? withhold(r, "kendra_cross_check") : r));
  return { records: cleaned, check, shared: { placeholderPins: shared.placeholderPins.size, placeholderPoints: shared.placeholderPoints, pairPoints: shared.pairPoints } };
}

/** Kendras in the previous snapshot that the newest one no longer lists: unranked, possibly closed. */
export function vanishedKendras(previous: readonly SourceKendra[], current: readonly SourceKendra[]): UnrankedDetail[] {
  const present = new Set(current.map((r) => r.storeCode));
  return previous.filter((r) => !present.has(r.storeCode)).map((r) => ({ code: r.storeCode, address: r.kendraAddress, district: r.districtName, state: r.stateName, pin: r.pinCode, status: "unverified", possiblyClosed: true }));
}

/** Assemble all outputs; records null means no PIN snapshot (no directory points or names). */
export function assembleKendraData(source: KendraSource, records: readonly PinDirectoryRecord[] | null): AssembledData {
  const { records: cleaned, check, shared } = records === null ? { records: [], check: { districts: [], points: new Map<string, number>() }, shared: { placeholderPins: 0, placeholderPoints: 0, pairPoints: 0 } } : withholdDistrusted(records, source.rows);
  const facts = new Map<string, PinFacts>(cleaned.map((r) => [r.pin, { lat: r.lat, lng: r.lng, district: r.district, state: r.state }]));
  const built = buildKendraData(source.rows, facts);
  const vanished = vanishedKendras(source.previousRows ?? [], source.rows);
  for (const v of vanished) built.unverified[v.pin] = [...(built.unverified[v.pin] ?? []), v];
  const rankedForCheck = built.index.flatMap(([lat, lng, stateId, local]) => { const d = built.states.get(stateId)?.[local]; return d === undefined ? [] : [{ lat, lng, pin: d.pin, state: d.state, district: d.district }]; });
  const overruled = pinsOverruledByKendras(cleaned.flatMap((r) => (r.lat === null || r.lng === null ? [] : [{ pin: r.pin, lat: r.lat, lng: r.lng, state: r.state, district: r.district }])), rankedForCheck);
  const final = cleaned.map((r) => (overruled.has(r.pin) ? { ...r, lat: null, lng: null, flags: [...r.flags, "own_kendras_disagree"] } : r));
  const { dir, shards: areas } = buildPinArtifacts(final);
  const pins: PinFile = { dir, ...built.pins, exact: { ...built.pins.exact, ...Object.fromEntries(overruled) } };
  const ranked = built.index.flatMap(([lat, lng, stateId, local]) => { const detail = built.states.get(stateId)?.[local]; return detail === undefined ? [] : [{ lat, lng, detail }]; });
  const { shards: kendraShards, boxes } = buildKendraShards(ranked);
  const unverifiedCount = Object.values(built.unverified).reduce((n, list) => n + list.length, 0);
  const manifest: KendraManifest = { version: MANIFEST_VERSION, fetched_at_utc: source.fetchedAtUtc, source_url: source.sourceUrl, count: built.index.length, unverified_count: unverifiedCount, shards: boxes };
  const areaShards = new Map<string, Readonly<Record<string, PinAreaEntry>>>(areas);
  return {
    index: built.index,
    states: built.states,
    pins,
    unverified: built.unverified,
    manifest,
    kendraShards,
    pinShards: buildPinShards(pins, areaShards, built.unverified),
    report: { ...kendraBuildReport(source.rows, built.statuses, check), sharedDirectoryPoints: shared, overruledByOwnKendras: [...overruled.keys()].sort(), vanished: vanished.map((v) => v.code) },
    located: Object.keys(dir).length,
  };
}
