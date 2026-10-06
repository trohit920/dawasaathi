/**
 * @file Option lists for the confirm editor: units, release types (labels are the
 * English words printed on Indian packs) and dosage forms from the vocabulary.
 */
import { STRENGTH_UNITS } from "@/lib/extract/schema";
import { dosageChoices } from "@/lib/match/reading";
import { ReleaseType } from "@/lib/match/types";
import enMessages from "@/lib/i18n/locales/en.json";
import { type MessageKey, type Translate, translator } from "@/lib/i18n/t";

/** Strength units. */
export const UNIT_OPTIONS: readonly string[] = STRENGTH_UNITS;

/** Release types with their printed English names (IR is "not stated / immediate"). */
export const RELEASE_LABEL: Readonly<Record<ReleaseType, string>> = {
  [ReleaseType.IR]: "",
  [ReleaseType.SR]: "Sustained release",
  [ReleaseType.ER]: "Extended release",
  [ReleaseType.PR]: "Prolonged release",
  [ReleaseType.CR]: "Controlled release",
  [ReleaseType.MR]: "Modified release",
  [ReleaseType.DR_GR]: "Gastro-resistant (delayed release)",
};

/** Release choices in display order. */
export const RELEASE_OPTIONS: readonly ReleaseType[] = Object.values(ReleaseType);

/** Message key of a dosage choice ("tablet|true" to "dosage.tablet_fc"). */
export function dosageKey(key: string): MessageKey {
  const [form = "", film] = key.split("|");
  return `dosage.${form}${film === "true" ? "_fc" : ""}` as MessageKey;
}

/** English dosage terms (printed on strips; shown in brackets in every other locale). */
const ENGLISH: Translate = translator(enMessages.messages);

/** Dosage choices with their English label, sorted by it. */
export const DOSAGE_CHOICES = dosageChoices()
  .map((c) => ({ ...c, key: `${c.form}|${String(c.filmCoated)}` }))
  .map((c) => ({ ...c, messageKey: dosageKey(c.key), label: ENGLISH(dosageKey(c.key)) }))
  .sort((a, b) => (a.label < b.label ? -1 : 1));

/** Option label: English alone, or a distinct local label with the English term in brackets. */
export function dosageLabel(choice: { readonly messageKey: MessageKey; readonly label: string }, t: Translate, locale: string): string {
  return locale === "en" ? choice.label : `${t(choice.messageKey)} (${choice.label})`;
}

/** Release type for a select value. */
export const RELEASE_BY_VALUE: ReadonlyMap<string, ReleaseType> = new Map(RELEASE_OPTIONS.map((r) => [r, r]));
