/**
 * @file Writes the Kendra and PIN data from the newest snapshots (I/O adapter over
 * lib/kendra/assemble.ts). Sharded layout used by the app: kendras/manifest.json,
 * kendras/shards/NN.json and pins/NN.json (NN = 2-digit PIN prefix), plus
 * pins/meta.json (attribution) and kendras/build-report.json. Legacy whole files
 * (kendras/index.json, pins.json, unverified.json, states/) are kept for the MCP server.
 * Without a snapshot it writes empty outputs. No contact field exists in the input.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { assembleKendraData, type KendraSource } from "../lib/kendra/assemble";
import type { SourceKendra } from "../lib/kendra/data";
import { createLogger } from "../lib/observe/logger";
import { readLatestPinSnapshot } from "./pin-snapshot";

const SNAPSHOT_ROOT = "data/snapshots";
const SNAPSHOT_NAME = /^\d{8}T\d{6}Z$/u;
const OUT = "public/data/kendras";
const PIN_OUT = "public/data/pins";
const logger = createLogger({ component: "build-kendras" });
/** The newest snapshot and the one before it (for vanished Kendras). */
const PAIR_OF_SNAPSHOTS = 2;

/** Snapshot meta fields used for provenance. */
interface Meta { readonly kendras: { readonly source_url: string; readonly fetched_at_utc: string } }

/** Kendra rows of one snapshot directory. */
function rowsOf(name: string): SourceKendra[] {
  return JSON.parse(readFileSync(join(SNAPSHOT_ROOT, name, "kendras.json"), "utf8")) as SourceKendra[];
}

/** Rows and provenance from the newest snapshot (plus the previous one's rows), or an empty set. */
function readSource(): KendraSource {
  const names = existsSync(SNAPSHOT_ROOT) ? readdirSync(SNAPSHOT_ROOT).filter((n) => SNAPSHOT_NAME.test(n)).sort() : [];
  const [previous, latest] = names.slice(-PAIR_OF_SNAPSHOTS).length === PAIR_OF_SNAPSHOTS ? names.slice(-PAIR_OF_SNAPSHOTS) : [undefined, names[names.length - 1]];
  if (latest === undefined) {
    logger.warn("no snapshot found; writing an empty Kendra index");
    return { rows: [], sourceUrl: "none", fetchedAtUtc: "1970-01-01T00:00:00Z" };
  }
  const dir = join(SNAPSHOT_ROOT, latest);
  const meta = JSON.parse(readFileSync(join(dir, "meta.json"), "utf8")) as Meta;
  return { rows: rowsOf(latest), previousRows: previous === undefined ? [] : rowsOf(previous), sourceUrl: meta.kendras.source_url, fetchedAtUtc: meta.kendras.fetched_at_utc };
}

/** Recreate an output directory. */
function fresh(path: string): void {
  rmSync(path, { recursive: true, force: true });
  mkdirSync(path, { recursive: true });
}

/** Write a JSON file. */
function write(path: string, value: unknown): void {
  writeFileSync(path, JSON.stringify(value));
}

/** Write all outputs. */
function main(): void {
  const source = readSource();
  const pinSnapshot = readLatestPinSnapshot();
  if (pinSnapshot === null) logger.warn("no PIN snapshot found; PIN lookups will use Kendra centroids and flagged prefixes");
  const data = assembleKendraData(source, pinSnapshot?.records ?? null);
  fresh(join(OUT, "states"));
  fresh(join(OUT, "shards"));
  fresh(PIN_OUT);
  write(join(OUT, "index.json"), { fetched_at_utc: source.fetchedAtUtc, source_url: source.sourceUrl, count: data.index.length, unverified_count: data.manifest.unverified_count, rows: data.index });
  write(join(OUT, "pins.json"), data.pins);
  write(join(OUT, "unverified.json"), data.unverified);
  for (const [stateId, details] of data.states) write(join(OUT, "states", `${String(stateId)}.json`), details);
  write(join(OUT, "manifest.json"), data.manifest);
  for (const [key, rows] of data.kendraShards) write(join(OUT, "shards", `${key}.json`), rows);
  for (const [key, shard] of data.pinShards) write(join(PIN_OUT, `${key}.json`), shard);
  writeFileSync(join(OUT, "build-report.json"), `${JSON.stringify(data.report, null, 1)}\n`);
  if (pinSnapshot !== null) {
    const { india_post: indiaPost, geonames, fetched_at_utc: fetchedAtUtc } = pinSnapshot.meta;
    write(join(PIN_OUT, "meta.json"), { fetched_at_utc: fetchedAtUtc, source_updated: indiaPost.source_updated, source_url: indiaPost.official_resource, attribution: [indiaPost.attribution, geonames.attribution], pins: pinSnapshot.records.length, located: data.located });
  }
  logger.info({ ranked: data.index.length, unranked: data.manifest.unverified_count, kendraShards: data.kendraShards.size, pinShards: data.pinShards.size, distrustedDistricts: data.report.directoryCrossCheck.distrustedDistricts.length, distrustedPins: data.report.directoryCrossCheck.distrustedPins }, "kendra data built");
}

main();
