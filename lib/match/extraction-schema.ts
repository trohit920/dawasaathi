/**
 * @file zod schema for the strip extraction contract (StripExtraction).
 * Used by the matcher CLI to validate JSONL input; WP3 builds its model output schema
 * on the same shape. Decimal values are strings by design.
 */
import "./zod-config";
import { z } from "zod";
import type { StripExtraction } from "./extraction-types";

const decimal = z.string();

/** Schema for one extracted component. */
export const extractedComponentSchema = z.strictObject({
  name_as_printed: z.string(),
  molecule: z.string(),
  salt_form: z.string().nullable(),
  strength_value: decimal,
  strength_unit: z.string(),
  per_volume_value: decimal.nullable(),
  per_volume_unit: z.string().nullable(),
  eq_to: z.strictObject({ molecule: z.string(), strength_value: decimal, strength_unit: z.string() }).nullable(),
  release_as_printed: z.string().nullable(),
});

/** Schema for a full strip extraction. */
export const stripExtractionSchema = z.strictObject({
  is_medicine_pack: z.boolean(),
  composition_printed: z.boolean(),
  brand_name: z.string().nullable(),
  components: z.array(extractedComponentSchema),
  dosage_form_as_printed: z.string(),
  release_as_printed: z.string().nullable(),
  pack_count: z.number().int().nullable(),
  pack_volume_ml: decimal.nullable(),
  printed_mrp_inr: decimal.nullable(),
  mrp_applies_to: z.enum(["pack", "unit", "unknown"]),
  unreadable_fields: z.array(z.string()),
});

/** Compile-time proof that the schema output is assignable to the contract. */
export type SchemaMatchesContract = z.infer<typeof stripExtractionSchema> extends StripExtraction ? true : never;
/** Fails to compile if the schema drifts from the contract. */
export const CONTRACT_CHECK: SchemaMatchesContract = true;
