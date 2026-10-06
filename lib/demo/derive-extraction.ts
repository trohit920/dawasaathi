/**
 * @file Derives the extraction JSON of a demo strip from its render inputs (pure).
 * The same spec draws the image and produces the reading, so the demo never needs an
 * API call and the reading always agrees with what is printed.
 */
import type { ExtractedComponent, StripExtraction } from "../match/extraction-types";
import { DEMO_MAKER, type DemoComponent, type DemoSpec, demoLabel } from "./gallery";

/** Extraction component for one printed line. */
function toComponent(c: DemoComponent): ExtractedComponent {
  return {
    name_as_printed: c.printed,
    molecule: c.molecule,
    salt_form: c.salt,
    strength_value: c.value,
    strength_unit: c.unit,
    per_volume_value: c.perVolumeMl ?? null,
    per_volume_unit: c.perVolumeMl === undefined ? null : "ml",
    eq_to: c.eqTo === undefined ? null : { molecule: c.eqTo.molecule, strength_value: c.eqTo.value, strength_unit: c.eqTo.unit },
    release_as_printed: c.release ?? null,
  };
}

/** Strip extraction for a demo spec. */
export function deriveExtraction(spec: DemoSpec): StripExtraction {
  return {
    is_medicine_pack: true,
    composition_printed: true,
    brand_name: `${demoLabel(spec.id)} / ${DEMO_MAKER}`,
    components: spec.components.map(toComponent),
    dosage_form_as_printed: spec.dosagePrinted,
    release_as_printed: null,
    pack_count: spec.packCount,
    pack_volume_ml: spec.packVolumeMl,
    printed_mrp_inr: spec.mrp,
    mrp_applies_to: spec.mrp === null ? "unknown" : "pack",
    unreadable_fields: spec.mrp === null ? ["printed_mrp_inr"] : [],
  };
}
