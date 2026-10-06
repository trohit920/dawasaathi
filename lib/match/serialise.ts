/**
 * @file JSON (de)serialisation of compositions and of the catalogue file.
 * Rationals are written as "num/den" strings so catalogue.json stays exact; loading is
 * zod-validated and a bad file raises CatalogueError.
 */
import "./zod-config";
import { z } from "zod";
import { buildIndex, type CatalogueIndex } from "./catalogue-index";
import { CatalogueError } from "./errors";
import { fromFractionString, toFractionString } from "./rational";
import { type Composition, DosageForm, type ParsedProduct, type Rational, ReleaseType, type Strength } from "./types";

/** Current catalogue file format version. */
export const CATALOGUE_VERSION = 1;

const rationalText = z.string().transform((text, ctx): Rational => {
  const value = fromFractionString(text);
  if (value === null) {
    ctx.addIssue({ code: "custom", message: `bad rational ${text}` });
    return z.NEVER;
  }
  return value;
});
const strength = z.strictObject({
  dim: z.enum(["mass", "iu", "units", "percent_ww", "percent_wv", "percent_vv"]),
  amount: rationalText,
});
const component = z.strictObject({
  molecule: z.string().min(1),
  saltForm: z.string().nullable(),
  strength: z.strictObject({ total: strength.nullable(), perMl: strength.nullable() }),
  release: z.enum(ReleaseType),
  basis: z.enum(["as_labelled", "base_eq", "elemental"]),
});
const composition = z.strictObject({
  components: z.array(component).min(1),
  dosageForm: z.enum(DosageForm),
  filmCoated: z.boolean(),
  release: z.enum(ReleaseType),
});
const product = z.strictObject({
  drugCode: z.number().int(),
  genericName: z.string(),
  groupName: z.string(),
  unitSize: z.string(),
  mrp: z.number().nonnegative(),
  form: z.enum(["F1", "F1b", "F1c", "F2", "F2b", "F3", "F3b", "F4", "F8"]),
  composition,
});
const catalogueFile = z.strictObject({
  version: z.literal(CATALOGUE_VERSION),
  source_url: z.string(),
  fetched_at_utc: z.string(),
  snapshot: z.string(),
  products: z.array(product),
  /** Names of medicine rows that could not be parsed (no codes, no prices). */
  unparsed_medicines: z.array(z.string()).default([]),
});

/** Parsed catalogue file metadata plus its index. */
export interface LoadedCatalogue {
  readonly sourceUrl: string;
  readonly fetchedAtUtc: string;
  readonly snapshot: string;
  readonly index: CatalogueIndex;
}

/** Serialise one strength with its rational as 'num/den'. */
function strengthJson(value: Strength | null): { dim: string; amount: string } | null {
  return value === null ? null : { dim: value.dim, amount: toFractionString(value.amount) };
}

/** Serialise a composition to plain JSON. */
export function compositionToJson(value: Composition): unknown {
  return {
    components: value.components.map((c) => ({
      molecule: c.molecule,
      saltForm: c.saltForm,
      strength: { total: strengthJson(c.strength.total), perMl: strengthJson(c.strength.perMl) },
      release: c.release,
      basis: c.basis,
    })),
    dosageForm: value.dosageForm,
    filmCoated: value.filmCoated,
    release: value.release,
  };
}

/** Serialise one parsed product for catalogue.json. */
export function productToJson(value: ParsedProduct): unknown {
  return { ...value.row, form: value.form, composition: compositionToJson(value.composition) };
}

/** Parse a composition serialised by compositionToJson (worker messages); throws CatalogueError. */
export function compositionFromJson(json: unknown): Composition {
  const result = composition.safeParse(json);
  if (!result.success) {
    throw new CatalogueError("CATALOGUE_INVALID", `composition: ${result.error.message}`);
  }
  return result.data;
}

/** Validate and load catalogue.json content into an index. */
export function loadCatalogue(json: unknown): LoadedCatalogue {
  const result = catalogueFile.safeParse(json);
  if (!result.success) {
    throw new CatalogueError("CATALOGUE_INVALID", result.error.message);
  }
  const products: ParsedProduct[] = result.data.products.map((p) => ({
    kind: "parsed",
    row: { drugCode: p.drugCode, genericName: p.genericName, groupName: p.groupName, unitSize: p.unitSize, mrp: p.mrp },
    form: p.form,
    composition: p.composition,
  }));
  return {
    sourceUrl: result.data.source_url,
    fetchedAtUtc: result.data.fetched_at_utc,
    snapshot: result.data.snapshot,
    index: buildIndex(products, result.data.unparsed_medicines),
  };
}
