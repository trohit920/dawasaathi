/**
 * @file S4 "equivalent to" editor: the strength that is matched when present. Blocks only
 * a self-contradictory pair (equivalent amount above the salt); an unusual ratio, or a
 * changed salt strength, holds confirmation until the matched strength is checked.
 */
import { eqToInconsistent, type ReadingComponent } from "@/lib/match/reading";
import { EqCheck } from "./ComponentRow";
import type { Translate } from "@/lib/i18n/t";
import { BUTTON_QUIET, INPUT, LABEL } from "../common/ui";
import { UNIT_OPTIONS } from "./options";

/** Props for EqToFields. */
export interface EqToFieldsProps {
  readonly id: (name: string) => string;
  readonly component: ReadingComponent;
  readonly t: Translate;
  readonly set: (patch: Partial<ReadingComponent>) => void;
}

/** The eq.-to section of one ingredient. */
export function EqToFields({ id, component: c, t, set }: EqToFieldsProps): React.JSX.Element {
  if (c.eqTo === null) {
    return <button type="button" className={BUTTON_QUIET} data-field="eq-add" onClick={() => { set({ eqTo: { molecule: c.molecule, value: "", unit: c.unit } }); }}>{t("confirm.eqTo.add")}</button>;
  }
  const eq = c.eqTo;
  return (
    <fieldset className="space-y-3 rounded-control bg-foil p-3" data-testid="eq-to">
      <legend className="float-left mb-2 w-full font-bold">{t("confirm.eqTo.title")}</legend>
      <div className="clear-both grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className={`${LABEL} flex flex-col gap-1.5`} htmlFor={id("eq-molecule")}>{t("confirm.eqTo.molecule")}<input id={id("eq-molecule")} data-field="eq-molecule" lang="en" className={INPUT} value={eq.molecule} onChange={(e) => { set({ eqTo: { ...eq, molecule: e.target.value } }); }} /></label>
        <label className={`${LABEL} flex flex-col gap-1.5`} htmlFor={id("eq-value")}>{t("confirm.eqTo.value")}<input id={id("eq-value")} data-field="eq-value" inputMode="decimal" className={INPUT} value={eq.value} onChange={(e) => { set({ eqTo: { ...eq, value: e.target.value.trim() } }); }} /></label>
        <label className={`${LABEL} flex flex-col gap-1.5`} htmlFor={id("eq-unit")}>{t("confirm.unit")}<select id={id("eq-unit")} data-field="eq-unit" className={INPUT} value={eq.unit} onChange={(e) => { set({ eqTo: { ...eq, unit: e.target.value } }); }}>{UNIT_OPTIONS.map((u) => <option key={u} value={u}>{u}</option>)}</select></label>
      </div>
      {eqToInconsistent(c) ? <p role="alert" className="rule clear-both font-semibold text-ink" data-testid="eq-inconsistent">{t("confirm.eqTo.inconsistent")}</p> : null}
      {c.eqToChecked ? null : <EqCheck c={c} t={t} onConfirm={() => { set({ eqToChecked: true }); }} />}
      <button type="button" className={BUTTON_QUIET} onClick={() => { set({ eqTo: null }); }}>{t("confirm.eqTo.remove")}</button>
    </fieldset>
  );
}
