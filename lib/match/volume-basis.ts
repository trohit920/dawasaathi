/**
 * @file Volume-basis rule shared by the catalogue parser and the strip normaliser.
 * In liquid and injectable forms, a mass, IU or unit strength without a per-volume
 * basis is ambiguous (per 5 ml? per vial?), so both sides abstain. Percent strengths
 * are concentrations already and are exempt.
 */
import { type Component, DosageForm } from "./types";

/** Forms whose strengths must be stated per volume. */
export const VOLUME_BASIS_FORMS: ReadonlySet<DosageForm> = new Set([
  DosageForm.Syrup,
  DosageForm.DrySyrup,
  DosageForm.OralSuspension,
  DosageForm.OralSolution,
  DosageForm.OralDrops,
  DosageForm.EyeDrops,
  DosageForm.EarDrops,
  DosageForm.Injection,
  DosageForm.Infusion,
]);

const PERCENT_DIMS = new Set(["percent_ww", "percent_wv", "percent_vv"]);

/** True when a component in a liquid form states a non-percent strength without per-ml. */
export function lacksVolumeBasis(component: Component, form: DosageForm): boolean {
  if (!VOLUME_BASIS_FORMS.has(form) || component.strength.perMl !== null) {
    return false;
  }
  const total = component.strength.total;
  return total !== null && !PERCENT_DIMS.has(total.dim);
}
