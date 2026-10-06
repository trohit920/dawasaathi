/**
 * @file Structured-output schema for strip extraction (sent to the model) and the
 * stricter client-side validation applied afterwards.
 * Structured outputs strip numeric and length constraints, so the model schema only
 * fixes shape and enums; decimals and counts are re-checked here. The inferred type is
 * assignable to the matcher's StripExtraction contract (checked at compile time).
 */
import "../match/zod-config";
import { z } from "zod";
import type { StripExtraction } from "../match/extraction-types";

/** Strength units the model may report; "%" alone means the basis was not printed. */
export const STRENGTH_UNITS = ["mg", "mcg", "g", "IU", "units", "% w/w", "% w/v", "% v/v", "%"] as const;

const component = z.strictObject({
  name_as_printed: z.string(),
  molecule: z.string(),
  salt_form: z.string().nullable(),
  strength_value: z.string(),
  strength_unit: z.enum(STRENGTH_UNITS),
  per_volume_value: z.string().nullable(),
  per_volume_unit: z.enum(["ml"]).nullable(),
  eq_to: z.strictObject({ molecule: z.string(), strength_value: z.string(), strength_unit: z.enum(STRENGTH_UNITS) }).nullable(),
  release_as_printed: z.string().nullable(),
});

/** Schema given to the model via output_config.format. */
export const modelExtractionSchema = z.strictObject({
  is_medicine_pack: z.boolean(),
  composition_printed: z.boolean(),
  brand_name: z.string().nullable(),
  components: z.array(component),
  dosage_form_as_printed: z.string(),
  release_as_printed: z.string().nullable(),
  pack_count: z.number().int().nullable(),
  pack_volume_ml: z.string().nullable(),
  printed_mrp_inr: z.string().nullable(),
  mrp_applies_to: z.enum(["pack", "unit", "unknown"]),
  unreadable_fields: z.array(z.string()),
});

/** Parsed model output. */
export type ModelExtraction = z.infer<typeof modelExtractionSchema>;

/** Compile-time proof that model output satisfies the matcher contract. */
export const CONTRACT_CHECK: ModelExtraction extends StripExtraction ? true : never = true;

const DECIMAL = /^\d+(?:\.\d+)?$/u;
const MAX_PACK_COUNT = 1000;
const MAX_COMPONENTS = 12;

const decimalOrNull = (value: string | null): boolean => value === null || DECIMAL.test(value);

/** Client-side constraint check the API cannot enforce; returns problems found. */
export function constraintProblems(value: ModelExtraction): string[] {
  const problems: string[] = [];
  if (value.components.length > MAX_COMPONENTS) {
    problems.push("too_many_components");
  }
  value.components.forEach((c, i) => {
    if (!DECIMAL.test(c.strength_value)) {
      problems.push(`components.${String(i)}.strength_value`);
    }
    if (!decimalOrNull(c.per_volume_value) || (c.eq_to !== null && !DECIMAL.test(c.eq_to.strength_value))) {
      problems.push(`components.${String(i)}.decimal`);
    }
  });
  if (value.pack_count !== null && (value.pack_count < 1 || value.pack_count > MAX_PACK_COUNT)) {
    problems.push("pack_count");
  }
  if (!decimalOrNull(value.pack_volume_ml) || !decimalOrNull(value.printed_mrp_inr)) {
    problems.push("decimal_fields");
  }
  return problems;
}
