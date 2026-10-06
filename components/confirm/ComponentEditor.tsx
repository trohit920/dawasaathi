/**
 * @file S4 editor for one ingredient: molecule (catalogue suggestions), salt form,
 * strength and unit, per-volume, "equivalent to", and release. Every field the matcher
 * reads is editable here. Opens in place inside the composition sheet.
 */
import type { ReadingComponent } from "@/lib/match/reading";
import type { Translate } from "@/lib/i18n/t";
import { BUTTON_PRIMARY, BUTTON_QUIET_DANGER, INPUT, LABEL } from "../common/ui";
import { EqToFields } from "./EqToFields";
import { RELEASE_BY_VALUE, RELEASE_LABEL, RELEASE_OPTIONS, UNIT_OPTIONS } from "./options";
import { displayMolecule } from "@/lib/client/display-name";

/** Props for ComponentEditor. */
export interface ComponentEditorProps {
  readonly index: number;
  readonly component: ReadingComponent;
  readonly t: Translate;
  readonly onChange: (patch: Partial<ReadingComponent>) => void;
  readonly onDone: () => void;
  readonly onRemove: () => void;
}

/** A labelled field. */
function Field({ id, label, children }: { readonly id: string; readonly label: string; readonly children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={LABEL}>{label}</label>
      {children}
    </div>
  );
}

/** Editor for one ingredient. */
export function ComponentEditor({ index, component: c, t, onChange, onDone, onRemove }: ComponentEditorProps): React.JSX.Element {
  const id = (name: string): string => `c${String(index)}-${name}`;
  const blankToNull = (v: string): string | null => (v.trim() === "" ? null : v);
  return (
    <li className="bg-paper px-4 py-4 ring-2 ring-ink ring-inset md:px-5" data-testid={`editor-${String(index)}`}>
      <p className="text-meta font-semibold text-ink-soft">{t("confirm.component", { n: index + 1 })}</p>
      <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field id={id("molecule")} label={t("confirm.molecule")}><input id={id("molecule")} data-field="molecule" list="molecule-list" lang="en" className={INPUT} value={displayMolecule(c.molecule)} onChange={(e) => { onChange({ molecule: e.target.value }); }} /></Field>
        <Field id={id("salt")} label={t("confirm.saltForm")}><input id={id("salt")} data-field="salt" lang="en" className={INPUT} value={c.saltForm ?? ""} onChange={(e) => { onChange({ saltForm: blankToNull(e.target.value) }); }} /></Field>
        <Field id={id("value")} label={t("confirm.strength")}><input id={id("value")} data-field="value" inputMode="decimal" className={INPUT} value={c.value} onChange={(e) => { onChange({ value: e.target.value.trim() }); }} /></Field>
        <Field id={id("unit")} label={t("confirm.unit")}><select id={id("unit")} data-field="unit" className={INPUT} value={c.unit} onChange={(e) => { onChange({ unit: e.target.value }); }}>{UNIT_OPTIONS.map((u) => <option key={u} value={u}>{u}</option>)}</select></Field>
        <Field id={id("per")} label={t("confirm.perVolume")}><input id={id("per")} data-field="per" inputMode="decimal" className={INPUT} value={c.perVolumeMl ?? ""} onChange={(e) => { onChange({ perVolumeMl: blankToNull(e.target.value.trim()) }); }} /></Field>
        <Field id={id("release")} label={t("confirm.release")}><select id={id("release")} data-field="release" className={INPUT} value={c.release} onChange={(e) => { onChange({ release: RELEASE_BY_VALUE.get(e.target.value) ?? c.release }); }}>{RELEASE_OPTIONS.map((r) => <option key={r} value={r}>{RELEASE_LABEL[r] === "" ? t("confirm.release.none") : RELEASE_LABEL[r]}</option>)}</select></Field>
      </div>
      <div className="mt-4"><EqToFields id={id} component={c} t={t} set={onChange} /></div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" onClick={onDone} className={BUTTON_PRIMARY} data-testid="editor-done">{t("confirm.done")}</button>
        <button type="button" onClick={onRemove} className={BUTTON_QUIET_DANGER} data-field="remove-component">{t("confirm.remove")}</button>
      </div>
    </li>
  );
}
