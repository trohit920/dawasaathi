"use client";
/**
 * @file Typed entry (B3): type the salt names, strengths and form from the strip, with
 * catalogue suggestions for the names, then check everything on the same S4 confirm
 * screen as a photo. Nothing is matched before that confirmation.
 */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { moleculeSuggestions } from "@/lib/client/matcher-client";
import { useFlow } from "@/lib/client/use-flow";
import { useT } from "@/lib/client/use-t";
import type { Messages, Translate } from "@/lib/i18n/t";
import { BUTTON_PRIMARY, BUTTON_QUIET_DANGER, BUTTON_SMALL, INPUT, LABEL, NOTE_ALERT } from "../common/ui";
import { buildMoleculeIndex, type MoleculeIndex } from "@/lib/match/molecule-suggest";
import { DOSAGE_CHOICES, dosageLabel, UNIT_OPTIONS } from "../confirm/options";
import { MoleculeField } from "./MoleculeField";
import { EMPTY_ROW, filledRows, type TypedRow, typedReading, unconfirmedNames } from "./typed-reading";
import { rememberUnrecognised } from "./typed-unrecognised";

/** Props for TypeEntry. */
export interface TypeEntryProps {
  readonly locale: string;
  readonly messages: Messages;
}

/** Most ingredient rows offered (strips rarely carry more than four salts). */
const MAX_ROWS = 6;

/** One ingredient row. */
function Row({ t, index, row, molecules, names, askToChoose, onChange, onRemove }: { readonly t: Translate; readonly index: number; readonly row: TypedRow; readonly molecules: MoleculeIndex | null; readonly names: readonly string[]; readonly askToChoose: boolean; readonly onChange: (r: TypedRow) => void; readonly onRemove: (() => void) | null }): React.JSX.Element {
  const id = (name: string): string => `t${String(index)}-${name}`;
  return (
    <li className="space-y-3 px-4 py-4 md:px-5" data-testid={`typed-row-${String(index)}`}>
      <p className="text-meta font-semibold text-ink-soft">{t("confirm.component", { n: index + 1 })}</p>
      <MoleculeField t={t} id={id("molecule")} value={row.molecule} index={molecules} names={names} settled={row.chosen === true || row.kept === true} askToChoose={askToChoose} onChange={(molecule, how) => { onChange({ ...row, molecule, chosen: how === "chosen", kept: how === "kept" }); }} />
      <div className="grid grid-cols-[1fr_8rem] gap-3">
        <div className="flex flex-col gap-1.5"><label htmlFor={id("value")} className={LABEL}>{t("confirm.strength")}</label><input id={id("value")} inputMode="decimal" className={INPUT} value={row.value} onChange={(e) => { onChange({ ...row, value: e.target.value.trim() }); }} /></div>
        <div className="flex flex-col gap-1.5"><label htmlFor={id("unit")} className={LABEL}>{t("confirm.unit")}</label><select id={id("unit")} className={INPUT} value={row.unit} onChange={(e) => { onChange({ ...row, unit: e.target.value }); }}>{UNIT_OPTIONS.map((u) => <option key={u} value={u}>{u}</option>)}</select></div>
      </div>
      {onRemove === null ? null : <button type="button" className={BUTTON_QUIET_DANGER} onClick={onRemove}>{t("confirm.remove")}</button>}
    </li>
  );
}

/** The typed-entry form. */
export function TypeEntry({ locale, messages }: TypeEntryProps): React.JSX.Element {
  const t = useT(messages);
  const router = useRouter();
  const { dispatch } = useFlow();
  const [rows, setRows] = useState<readonly TypedRow[]>([EMPTY_ROW]);
  const [dosage, setDosage] = useState("");
  const [missing, setMissing] = useState(false);
  const [molecules, setMolecules] = useState<MoleculeIndex | null>(null);
  const [names, setNames] = useState<readonly string[]>([]);
  const [askToChoose, setAskToChoose] = useState(false);
  useEffect(() => { moleculeSuggestions().then((m) => { setNames(m); setMolecules(buildMoleculeIndex(m)); }).catch(() => { setMolecules(null); }); }, []);
  const next = (): void => {
    if (filledRows(rows).length === 0) { setMissing(true); return; }
    if (unconfirmedNames(rows).length > 0) { setAskToChoose(true); return; }
    rememberUnrecognised(filledRows(rows).filter((r) => r.kept === true).map((r) => r.molecule));
    dispatch({ type: "EXTRACTED", source: { kind: "typed" }, reading: typedReading(rows, dosage), hintFields: [] });
    router.push(`/${locale}/confirm`);
  };
  const set = (i: number, r: TypedRow): void => { setRows(rows.map((x, j) => (j === i ? r : x))); setMissing(false); };
  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-sheet bg-foil">
        <ul className="perforated-list">{rows.map((r, i) => <Row key={`r${String(i)}`} t={t} index={i} row={r} molecules={molecules} names={names} askToChoose={askToChoose} onChange={(x) => { set(i, x); }} onRemove={rows.length === 1 ? null : () => { setRows(rows.filter((_, j) => j !== i)); }} />)}</ul>
        <div className="perforated flex flex-col gap-1.5 px-4 py-4 md:px-5">
          <label htmlFor="typed-dosage" className={LABEL}>{t("confirm.dosageForm")}</label>
          <select id="typed-dosage" className={INPUT} value={dosage} onChange={(e) => { setDosage(e.target.value); }}>
            <option value="">{t("confirm.dosage.choose")}</option>
            {DOSAGE_CHOICES.map((c) => <option key={c.key} value={c.key}>{dosageLabel(c, t, locale)}</option>)}
          </select>
        </div>
      </div>
      {rows.length < MAX_ROWS ? <button type="button" className={BUTTON_SMALL} onClick={() => { setRows([...rows, EMPTY_ROW]); }}>{t("type.addSalt")}</button> : null}
      {missing ? <p role="alert" className={NOTE_ALERT} data-testid="typed-missing">{t("type.missing")}</p> : null}
      <button type="button" className={`${BUTTON_PRIMARY} w-full`} onClick={next} data-testid="typed-next">{t("type.next")}</button>
    </div>
  );
}
