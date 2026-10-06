/**
 * @file Typed entry (pure): the rows a person types become a Reading in exactly the
 * shape the S4 confirm gate edits. Nothing is matched here; the reading still has to be
 * confirmed on S4. No price is filled in (the saving shows only if the user enters one).
 */
import { BLANK_READING_COMPONENT, type Reading } from "@/lib/match/reading";
import { DOSAGE_CHOICES } from "../confirm/options";

/** One typed ingredient row. */
export interface TypedRow {
  readonly molecule: string;
  readonly value: string;
  readonly unit: string;
  /** True when the name was chosen from the suggestions. */
  readonly chosen?: boolean;
  /** True when the user kept their own text ("my medicine is not in this list"). */
  readonly kept?: boolean;
}

/** A fresh empty row. */
export const EMPTY_ROW: TypedRow = { molecule: "", value: "", unit: BLANK_READING_COMPONENT.unit };

/** Rows that have both a salt name and a strength. */
export function filledRows(rows: readonly TypedRow[]): TypedRow[] {
  return rows.filter((r) => r.molecule.trim() !== "" && r.value.trim() !== "");
}

/** Filled rows whose name was neither chosen from the suggestions nor explicitly kept. */
export function unconfirmedNames(rows: readonly TypedRow[]): number[] {
  return rows.flatMap((r, i) => (filledRows([r]).length === 1 && r.chosen !== true && r.kept !== true ? [i] : []));
}

/** The Reading for the typed rows and the chosen dosage key (empty key: not chosen yet). */
export function typedReading(rows: readonly TypedRow[], dosageKey: string): Reading {
  const choice = DOSAGE_CHOICES.find((c) => c.key === dosageKey);
  return {
    isMedicinePack: true,
    compositionPrinted: true,
    components: filledRows(rows).map((r) => ({ ...BLANK_READING_COMPONENT, molecule: r.molecule.trim(), value: r.value.trim(), unit: r.unit })),
    dosage: choice === undefined ? null : { form: choice.form, filmCoated: choice.filmCoated },
    dosagePrinted: "",
    price: { mrp: null, appliesTo: "pack", packCount: null, packVolumeMl: null },
  };
}
