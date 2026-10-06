/**
 * @file The strip extraction contract the matcher accepts (WP3's zod schema must be
 * assignable to StripExtraction). Values are as printed; decimals are strings so no
 * float ever enters the matcher. The same shape carries user-confirmed edits.
 */

/** An "eq. to" statement: the strength expressed as the base (or elemental) molecule. */
export interface ExtractedEqTo {
  readonly molecule: string;
  readonly strength_value: string;
  readonly strength_unit: string;
}

/** One active ingredient as read from the strip. */
export interface ExtractedComponent {
  readonly name_as_printed: string;
  readonly molecule: string;
  readonly salt_form: string | null;
  readonly strength_value: string;
  readonly strength_unit: string;
  readonly per_volume_value: string | null;
  readonly per_volume_unit: string | null;
  readonly eq_to: ExtractedEqTo | null;
  readonly release_as_printed: string | null;
}

/** Whether a printed MRP is for the pack or for one unit. */
export type MrpAppliesTo = "pack" | "unit" | "unknown";

/** The full extraction for one strip or box. */
export interface StripExtraction {
  readonly is_medicine_pack: boolean;
  readonly composition_printed: boolean;
  readonly brand_name: string | null;
  readonly components: readonly ExtractedComponent[];
  readonly dosage_form_as_printed: string;
  readonly release_as_printed: string | null;
  readonly pack_count: number | null;
  readonly pack_volume_ml: string | null;
  readonly printed_mrp_inr: string | null;
  readonly mrp_applies_to: MrpAppliesTo;
  readonly unreadable_fields: readonly string[];
}
