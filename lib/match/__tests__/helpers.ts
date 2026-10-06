/**
 * @file Shared builders for matcher tests: the handwritten sample catalogue index and
 * compact constructors for strip extractions.
 */
import sampleRows from "../__fixtures__/catalogue.sample.json";
import { buildIndex, type CatalogueIndex } from "../catalogue-index";
import type { ExtractedComponent, StripExtraction } from "../extraction-types";
import { parseCatalogueRow } from "../parse-catalogue";
import type { CatalogueRow, MatchResult, NotParseable, ParsedProduct } from "../types";

/** Handwritten sample rows (invented codes and prices). */
export const SAMPLE_ROWS: readonly CatalogueRow[] = sampleRows;

/** Parser output for every sample row. */
export const SAMPLE_PARSED: readonly (ParsedProduct | NotParseable)[] = SAMPLE_ROWS.map((row) => parseCatalogueRow(row));

/** Index over the sample catalogue. */
export const SAMPLE_INDEX: CatalogueIndex = buildIndex(SAMPLE_PARSED);

/** Index over the parsed sample rows only (no unread rows), for NO_SAFE_MATCH reason tests. */
export const PARSED_ONLY_INDEX: CatalogueIndex = buildIndex(SAMPLE_PARSED.filter((r) => r.kind === "parsed"));

/** Optional parts of a component. */
export interface ComponentOptions {
  readonly perValue?: string | null;
  readonly perUnit?: string | null;
  readonly eqTo?: readonly [string, string, string];
  readonly release?: string;
}

/** Build one extracted component. */
export function comp(molecule: string, saltForm: string | null, value: string, unit: string, options: ComponentOptions = {}): ExtractedComponent {
  const perUnit = options.perUnit ?? (options.perValue === undefined ? null : "ml");
  return {
    name_as_printed: `${molecule} ${saltForm ?? ""} ${value} ${unit}`.trim(),
    molecule,
    salt_form: saltForm,
    strength_value: value,
    strength_unit: unit,
    per_volume_value: options.perValue ?? null,
    per_volume_unit: perUnit,
    eq_to: options.eqTo === undefined ? null : { molecule: options.eqTo[0], strength_value: options.eqTo[1], strength_unit: options.eqTo[2] },
    release_as_printed: options.release ?? null,
  };
}

/** Optional strip-level fields. */
export interface StripOptions {
  readonly release?: string;
  readonly mrp?: string | null;
  readonly packCount?: number | null;
  readonly packVolumeMl?: string | null;
  readonly appliesTo?: "pack" | "unit" | "unknown";
  readonly medicine?: boolean;
  readonly printed?: boolean;
}

/** Build a strip extraction. */
export function strip(components: readonly ExtractedComponent[], dosage = "Tablets", options: StripOptions = {}): StripExtraction {
  return {
    is_medicine_pack: options.medicine ?? true,
    composition_printed: options.printed ?? true,
    brand_name: null,
    components,
    dosage_form_as_printed: dosage,
    release_as_printed: options.release ?? null,
    pack_count: options.packCount ?? null,
    pack_volume_ml: options.packVolumeMl ?? null,
    printed_mrp_inr: options.mrp ?? null,
    mrp_applies_to: options.appliesTo ?? "pack",
    unreadable_fields: [],
  };
}

/** Summarise a match result as "MATCH:1001,1003", "NO_SAFE_MATCH:REASON" etc. */
export function summary(result: MatchResult): string {
  switch (result.status) {
    case "MATCH":
      return `MATCH:${result.products.map((p) => String(p.row.drugCode)).join(",")}`;
    case "NO_SAFE_MATCH":
    case "INVALID_INPUT":
      return `${result.status}:${result.reason}`;
    case "NOT_IN_CATALOGUE":
    case "CANNOT_VERIFY":
      return result.status;
  }
}

/** Look up a parsed sample product by drug code (throws in tests if absent). */
export function sampleProduct(drugCode: number): ParsedProduct {
  const found = SAMPLE_PARSED.find((p): p is ParsedProduct => p.kind === "parsed" && p.row.drugCode === drugCode);
  if (found === undefined) {
    throw new TypeError(`sample ${String(drugCode)} not parsed`);
  }
  return found;
}
