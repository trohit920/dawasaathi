/**
 * @file Pure construction of catalogue.json and build-report.json from snapshot rows.
 * Parse coverage is counted per grammar form and per NotParseable reason so the
 * published numbers come from the parser itself.
 */
import { parseCatalogueRow } from "./parse-catalogue";
import { CATALOGUE_VERSION, productToJson } from "./serialise";
import type { CatalogueRow, NotParseable, ParsedProduct } from "./types";
import { NotParseableReason } from "./types";
import { VOCAB } from "./vocab";

/** Number of example names kept per NotParseable reason in the report. */
export const EXAMPLES_PER_REASON = 5;
const PERCENT = 100;
const PCT_DECIMALS = 2;

/** Provenance of the rows being built. */
export interface BuildSource {
  readonly sourceUrl: string;
  readonly fetchedAtUtc: string;
  readonly snapshot: string;
}

/** Both output documents. */
export interface BuildArtifacts {
  readonly catalogue: Record<string, unknown>;
  readonly report: Record<string, unknown>;
  readonly parsed: readonly ParsedProduct[];
  readonly notParseable: readonly NotParseable[];
}

/** Count occurrences of each key (keys sorted for stable output). */
function tally(keys: readonly string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const key of [...keys].sort()) {
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

/** Up to EXAMPLES_PER_REASON example names per NotParseable reason. */
function examples(rows: readonly NotParseable[]): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const row of rows) {
    const list = result[row.reason] ?? [];
    if (list.length < EXAMPLES_PER_REASON) {
      list.push(row.row.genericName);
    }
    result[row.reason] = list;
  }
  return result;
}

/** Keep only the fields the catalogue publishes (drops ids and pipeline-derived fields). */
export function toCatalogueRow(row: CatalogueRow): CatalogueRow {
  return { drugCode: row.drugCode, genericName: row.genericName, groupName: row.groupName, unitSize: row.unitSize, mrp: row.mrp };
}

/** Parse all rows and build the catalogue and the build report. */
export function buildArtifacts(rows: readonly CatalogueRow[], source: BuildSource): BuildArtifacts {
  const results = rows.map((row) => parseCatalogueRow(toCatalogueRow(row)));
  const parsed = results.filter((r): r is ParsedProduct => r.kind === "parsed");
  const notParseable = results.filter((r): r is NotParseable => r.kind === "not_parseable");
  const surgical = notParseable.filter((r) => r.reason === NotParseableReason.SurgicalGroup).length;
  const medicines = rows.length - surgical;
  const coverage = medicines === 0 ? 0 : Number(((PERCENT * parsed.length) / medicines).toFixed(PCT_DECIMALS));
  const meta = { version: CATALOGUE_VERSION, source_url: source.sourceUrl, fetched_at_utc: source.fetchedAtUtc, snapshot: source.snapshot };
  return {
    catalogue: { ...meta, products: parsed.map(productToJson), unparsed_medicines: notParseable.filter((r) => r.reason !== NotParseableReason.SurgicalGroup).map((r) => r.row.genericName) },
    report: {
      ...meta,
      counts: {
        rows: rows.length,
        surgical_excluded: surgical,
        medicines,
        parsed: parsed.length,
        not_parseable_medicines: notParseable.length - surgical,
        parse_coverage_pct_of_medicines: coverage,
      },
      by_form: tally(parsed.map((p) => p.form)),
      by_reason: tally(notParseable.map((r) => r.reason)),
      examples_by_reason: examples(notParseable),
      vocabulary_review_status: VOCAB.reviewStatuses,
    },
    parsed,
    notParseable,
  };
}
