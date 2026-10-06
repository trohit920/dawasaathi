/**
 * @file "My list": several confirmed medicines collected in one session for a combined
 * slip. Pure functions only (add, remove, parse); storage lives in lib/client. Every
 * item is a reading the user already confirmed on S4, never an unconfirmed one.
 */
import { isReadingShape } from "../flow/session-store";
import type { Reading } from "../match/reading";

/** Most medicines one list holds (a slip stays readable at the counter). */
export const MAX_LIST_ITEMS = 12;

/** One confirmed medicine on the list. */
export interface ListItem {
  readonly reading: Reading;
  /** Demo strip id when the reading came from the demo gallery, else null. */
  readonly demoId: string | null;
}

/** Why an item could not be added. */
export type AddOutcome = "added" | "duplicate" | "full";

/** Stable identity of a reading: its components, form and price as confirmed. */
export function itemKey(item: ListItem): string {
  return JSON.stringify([item.reading.components, item.reading.dosage]);
}

/** Add an item unless it is already on the list or the list is full. */
export function addItem(list: readonly ListItem[], item: ListItem): { readonly list: readonly ListItem[]; readonly outcome: AddOutcome } {
  const key = itemKey(item);
  if (list.some((existing) => itemKey(existing) === key)) {
    return { list, outcome: "duplicate" };
  }
  if (list.length >= MAX_LIST_ITEMS) {
    return { list, outcome: "full" };
  }
  return { list: [...list, item], outcome: "added" };
}

/** Remove the item at an index (out-of-range indexes change nothing). */
export function removeItem(list: readonly ListItem[], index: number): readonly ListItem[] {
  return list.filter((_, i) => i !== index);
}

/** True when the list already holds this item. */
export function hasItem(list: readonly ListItem[], item: ListItem): boolean {
  const key = itemKey(item);
  return list.some((existing) => itemKey(existing) === key);
}

/** Parse stored JSON into a list; null when the data is malformed (start empty). */
export function parseList(raw: unknown): readonly ListItem[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_LIST_ITEMS) {
    return null;
  }
  const items = raw as unknown[];
  const valid = items.every((v) => typeof v === "object" && v !== null && isReadingShape((v as { reading?: unknown }).reading) && isDemoId((v as { demoId?: unknown }).demoId));
  return valid ? (items as ListItem[]) : null;
}

/** Demo ids are two digits, or null. */
function isDemoId(v: unknown): boolean {
  return v === null || (typeof v === "string" && /^\d{2}$/u.test(v));
}
