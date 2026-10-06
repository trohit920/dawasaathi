/**
 * @file Builds public/data/catalogue.json and build-report.json (I/O adapter).
 * Reads the newest data/snapshots/<id>/products.json; without a snapshot it falls back
 * to the handwritten fixture so CI can build. All parsing logic is in lib/match.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildArtifacts, type BuildSource } from "../lib/match/catalogue-build";
import type { CatalogueRow } from "../lib/match/types";
import { createLogger } from "../lib/observe/logger";

const JSON_INDENT = 2;

const SNAPSHOT_ROOT = "data/snapshots";
const SNAPSHOT_NAME = /^\d{8}T\d{6}Z$/u;
const FIXTURE = "data/tests/fixtures/products_small.json";
const OUT_DIR = "public/data";
const logger = createLogger({ component: "build-catalogue" });

interface SnapshotMeta {
  readonly products: { readonly source_url: string; readonly fetched_at_utc: string };
}

/** Newest complete snapshot directory name, or null. */
function latestSnapshot(): string | null {
  if (!existsSync(SNAPSHOT_ROOT)) {
    return null;
  }
  const names = readdirSync(SNAPSHOT_ROOT).filter((name) => SNAPSHOT_NAME.test(name)).sort();
  return names[names.length - 1] ?? null;
}

/** Rows and provenance from the latest snapshot, or the handwritten fixture. */
function readSource(): { rows: CatalogueRow[]; source: BuildSource } {
  const snapshot = latestSnapshot();
  if (snapshot === null) {
    logger.warn({ fixture: FIXTURE }, "no snapshot found; building from the handwritten fixture");
    const rows = JSON.parse(readFileSync(FIXTURE, "utf8")) as CatalogueRow[];
    return { rows, source: { sourceUrl: "fixture", fetchedAtUtc: "1970-01-01T00:00:00Z", snapshot: "fixture" } };
  }
  const dir = join(SNAPSHOT_ROOT, snapshot);
  const meta = JSON.parse(readFileSync(join(dir, "meta.json"), "utf8")) as SnapshotMeta;
  const rows = JSON.parse(readFileSync(join(dir, "products.json"), "utf8")) as CatalogueRow[];
  return { rows, source: { sourceUrl: meta.products.source_url, fetchedAtUtc: meta.products.fetched_at_utc, snapshot } };
}

/** Build and write catalogue.json and build-report.json. */
function main(): void {
  const { rows, source } = readSource();
  const artifacts = buildArtifacts(rows, source);
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(join(OUT_DIR, "catalogue.json"), `${JSON.stringify(artifacts.catalogue)}\n`);
  writeFileSync(join(OUT_DIR, "build-report.json"), `${JSON.stringify(artifacts.report, null, JSON_INDENT)}\n`);
  logger.info({ snapshot: source.snapshot, rows: rows.length, parsed: artifacts.parsed.length, notParseable: artifacts.notParseable.length }, "catalogue built");
}

main();
