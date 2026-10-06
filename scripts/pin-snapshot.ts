/**
 * @file Reads the newest PIN directory snapshot (I/O adapter for build-kendras): verifies
 * the records' SHA-256 against meta.json and returns records plus attribution. Without
 * a snapshot it returns null and the build writes no directory (lookups then fall back
 * to Kendra centroids and flagged prefixes).
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DawaSaathiError } from "../lib/errors";
import type { PinDirectoryRecord } from "../lib/kendra/pin-directory";

const PIN_SNAPSHOT_ROOT = "data/snapshots/pins";
const SNAPSHOT_NAME = /^\d{8}T\d{6}Z$/u;

/** Provenance written next to the shards for the attribution line. */
export interface PinSourceMeta {
  readonly fetched_at_utc: string;
  readonly india_post: { readonly source_updated: string; readonly attribution: string; readonly official_resource: string };
  readonly geonames: { readonly attribution: string };
}

/** Thrown when a snapshot's records do not match their recorded hash. */
export class PinSnapshotError extends DawaSaathiError {
  /** Wrap a snapshot integrity failure. */
  public constructor(message: string) {
    super("PIN_SNAPSHOT_INVALID", message);
  }
}

/** Records and provenance of the newest PIN snapshot, or null when there is none. */
export function readLatestPinSnapshot(): { records: PinDirectoryRecord[]; meta: PinSourceMeta } | null {
  const names = existsSync(PIN_SNAPSHOT_ROOT) ? readdirSync(PIN_SNAPSHOT_ROOT).filter((n) => SNAPSHOT_NAME.test(n)).sort() : [];
  const latest = names[names.length - 1];
  if (latest === undefined) {
    return null;
  }
  const dir = join(PIN_SNAPSHOT_ROOT, latest);
  const meta = JSON.parse(readFileSync(join(dir, "meta.json"), "utf8")) as PinSourceMeta & { readonly sha256: string };
  const payload = readFileSync(join(dir, "pins.json"));
  if (createHash("sha256").update(payload).digest("hex") !== meta.sha256) {
    throw new PinSnapshotError(`checksum mismatch for ${join(dir, "pins.json")}`);
  }
  return { records: JSON.parse(payload.toString("utf8")) as PinDirectoryRecord[], meta };
}
