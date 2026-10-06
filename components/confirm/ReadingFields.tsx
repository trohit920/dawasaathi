/**
 * @file S4 product-level fields: the dosage form (a vocabulary value, with the printed
 * text for reference) and the strip price used for the saving (MRP, what it is for,
 * pack count, pack volume). The saving uses only these confirmed values.
 */
import type { Reading, ReadingPrice } from "@/lib/match/reading";
import type { Translate } from "@/lib/i18n/t";
import { INPUT, LABEL, META } from "../common/ui";
import { DOSAGE_CHOICES, dosageLabel } from "./options";

/** Props shared by both sections. */
export interface ReadingFieldsProps {
  readonly reading: Reading;
  readonly t: Translate;
  readonly onChange: (next: Reading) => void;
  readonly flagged: (field: string) => boolean;
  /** UI locale, for the dosage labels (default English). */
  readonly locale?: string;
}

/** Forms counted in units (no pack volume): tablets, capsules, suppositories, patches, strips, rotacaps. */
const COUNTABLE = /tablet|capsule|suppositor|patch|disintegrating|rotacap/u;

/** True when the confirmed form is counted in units. */
export function isCountable(reading: Reading): boolean {
  return reading.dosage !== null && COUNTABLE.test(reading.dosage.form);
}

/** Dosage form select. */
export function DosageField({ reading, t, onChange, flagged, locale = "en" }: ReadingFieldsProps): React.JSX.Element {
  const value = reading.dosage === null ? "" : `${reading.dosage.form}|${String(reading.dosage.filmCoated)}`;
  const pick = (key: string): void => {
    const choice = DOSAGE_CHOICES.find((c) => c.key === key);
    onChange({ ...reading, dosage: choice === undefined ? null : { form: choice.form, filmCoated: choice.filmCoated } });
  };
  return (
    <div className={`perforated flex flex-col gap-1.5 px-4 py-4 md:px-5 ${flagged("dosage") ? "bg-turmeric-tint" : ""}`}>
      <label htmlFor="dosage" className={LABEL}>{t("confirm.dosageForm")}</label>
      <select id="dosage" data-field="dosage" className={INPUT} value={value} onChange={(e) => { pick(e.target.value); }}>
        <option value="">{t("confirm.dosage.choose")}</option>
        {DOSAGE_CHOICES.map((c) => <option key={c.key} value={c.key}>{dosageLabel(c, t, locale)}</option>)}
      </select>
      {reading.dosagePrinted.trim() === "" ? null : <p className={META} lang="en">{t("confirm.dosage.printed", { text: reading.dosagePrinted })}</p>}
    </div>
  );
}

/** Strip price fields. */
export function PriceFields({ reading, t, onChange, flagged }: ReadingFieldsProps): React.JSX.Element {
  const p = reading.price;
  const set = (patch: Partial<ReadingPrice>): void => { onChange({ ...reading, price: { ...p, ...patch } }); };
  const text = (v: string): string | null => (v.trim() === "" ? null : v.trim());
  const cls = (field: string): string => `${INPUT} ${flagged(field) ? "bg-turmeric-tint" : ""}`;
  return (
    <fieldset className="mt-8 space-y-3" data-testid="price-fields">
      <legend className="text-lead font-extrabold">{t("confirm.price.title")}</legend>
      <p className={META}>{t("confirm.price.note")}</p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className={`${LABEL} flex flex-col gap-1.5`} htmlFor="price-mrp">{t("confirm.price.mrp")}<input id="price-mrp" data-field="price-mrp" inputMode="decimal" className={cls("price.mrp")} value={p.mrp ?? ""} onChange={(e) => { set({ mrp: text(e.target.value) }); }} /></label>
        <label className={`${LABEL} flex flex-col gap-1.5`} htmlFor="price-applies">{t("confirm.price.appliesTo")}<select id="price-applies" data-field="price-applies" className={cls("price.appliesTo")} value={p.appliesTo} onChange={(e) => { set({ appliesTo: e.target.value as ReadingPrice["appliesTo"] }); }}><option value="pack">{t("confirm.price.pack")}</option><option value="unit">{t("confirm.price.unit")}</option><option value="unknown">{t("confirm.price.unknown")}</option></select></label>
        <label className={`${LABEL} flex flex-col gap-1.5`} htmlFor="price-count">{t("confirm.price.packCount")}<input id="price-count" data-field="price-count" inputMode="numeric" className={cls("price.packCount")} value={p.packCount ?? ""} onChange={(e) => { set({ packCount: text(e.target.value) }); }} /></label>
        {isCountable(reading) ? null : <label className={`${LABEL} flex flex-col gap-1.5`} htmlFor="price-volume">{t("confirm.price.packVolume")}<input id="price-volume" data-field="price-volume" inputMode="decimal" className={cls("price.packVolumeMl")} value={p.packVolumeMl ?? ""} onChange={(e) => { set({ packVolumeMl: text(e.target.value) }); }} /></label>}
      </div>
    </fieldset>
  );
}
