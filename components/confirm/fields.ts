/**
 * @file Which S4 controls show and edit each field the matcher compares. The key set is
 * exhaustive over the Composition, Component, StrengthSet and Strength types
 * (`satisfies Record<MatcherField, ...>`), so adding a field to those types fails
 * compilation until it has S4 controls. The coverage test renders every `show` marker
 * and drives every `edit` control, asserting the confirmed composition changes.
 */
import type { Component, Composition, Strength, StrengthSet } from "@/lib/match/types";

/** Every data field the matcher's types carry. */
export type MatcherField = keyof Composition | keyof Component | keyof StrengthSet | keyof Strength;

/** S4 markers for one field. */
export interface FieldControls {
  /** `data-field` markers that display the field. */
  readonly show: readonly string[];
  /** `data-field` markers whose edit changes the confirmed composition (or blocks it). */
  readonly edit: readonly string[];
}

/** compare.ts fields to their S4 controls. */
export const S4_FIELDS = {
  components: { show: ["component-list"], edit: ["add-component", "remove-component"] },
  molecule: { show: ["molecule"], edit: ["molecule"] },
  saltForm: { show: ["salt"], edit: ["salt"] },
  strength: { show: ["value", "unit", "per", "basis"], edit: ["value", "unit", "per", "eq-value", "eq-unit"] },
  total: { show: ["value", "basis"], edit: ["value", "eq-value"] },
  perMl: { show: ["per"], edit: ["per"] },
  dim: { show: ["unit"], edit: ["unit", "eq-unit"] },
  amount: { show: ["value", "basis"], edit: ["value", "eq-value"] },
  basis: { show: ["basis"], edit: ["eq-add", "eq-molecule"] },
  // Composition-level release is derived from the component releases on the S4 path.
  release: { show: ["release"], edit: ["release"] },
  dosageForm: { show: ["dosage"], edit: ["dosage"] },
  filmCoated: { show: ["dosage"], edit: ["dosage"] },
} as const satisfies Record<MatcherField, FieldControls>;
