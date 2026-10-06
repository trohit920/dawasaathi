"use client";
/**
 * @file Salt-name input with catalogue suggestions as large buttons under it, shown with
 * the Indian name ("Paracetamol", not "Acetaminophen"). A suggestion found through a
 * synonym says so ("matched via ..."). When nothing matches, close spellings are offered
 * ("Did you mean"). Choosing is required, or the user says the medicine is not in the
 * list and keeps their own text; nothing is ever applied for them.
 */
import { useState } from "react";
import { displayMolecule } from "@/lib/client/display-name";
import { closeSpellings } from "@/lib/client/edit-distance";
import type { MoleculeIndex } from "@/lib/match/molecule-suggest";
import { suggestMolecules } from "@/lib/match/molecule-suggest";
import type { Translate } from "@/lib/i18n/t";
import { BUTTON_QUIET, INPUT, LABEL, NOTE_CAUTION } from "../common/ui";

/** Props for MoleculeField. */
export interface MoleculeFieldProps {
  readonly t: Translate;
  readonly id: string;
  readonly value: string;
  readonly index: MoleculeIndex | null;
  /** Catalogue molecule names, for spelling suggestions. */
  readonly names: readonly string[];
  /** True once the value was chosen or kept. */
  readonly settled: boolean;
  /** Show the "choose a name" request (after the user tried to go on). */
  readonly askToChoose: boolean;
  readonly onChange: (value: string, how: "typed" | "chosen" | "kept") => void;
}

/** One suggestion button. */
function Choice({ label, note, onPick }: { readonly label: string; readonly note: string | null; readonly onPick: () => void }): React.JSX.Element {
  return (
    <li className="border-t border-foil-edge/40 first:border-t-0">
      <button type="button" className="tap flex w-full flex-col items-start px-3 py-2 text-left hover:bg-foil" onClick={onPick}>
        <span className="font-semibold capitalize" lang="en">{label}</span>
        {note === null ? null : <span className="text-meta text-ink-soft">{note}</span>}
      </button>
    </li>
  );
}

/** The field. */
export function MoleculeField({ t, id, value, index, names, settled, askToChoose, onChange }: MoleculeFieldProps): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const q = value.trim().toLowerCase();
  const found = open && index !== null ? suggestMolecules(index, value).filter((s) => displayMolecule(s.molecule).toLowerCase() !== q) : [];
  const spelling = open && found.length === 0 ? closeSpellings(value, names) : [];
  const pick = (name: string): void => { onChange(displayMolecule(name), "chosen"); setOpen(false); };
  const viaNote = (molecule: string, via: string | null): string | null => (via === null || via.toLowerCase() === displayMolecule(molecule).toLowerCase() ? null : t("type.via", { via }));
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={LABEL}>{t("confirm.molecule")}</label>
      <input id={id} lang="en" autoComplete="off" className={INPUT} value={value} onChange={(e) => { onChange(e.target.value, "typed"); setOpen(true); }} />
      <p className="sr-only" aria-live="polite">{found.length + spelling.length === 0 ? "" : t("type.suggestions", { n: found.length + spelling.length })}</p>
      {found.length === 0 ? null : <ul className="overflow-hidden rounded-control border-2 border-foil-edge bg-paper" data-testid={`${id}-suggestions`}>{found.map((s) => <Choice key={`${s.molecule}-${s.via ?? ""}`} label={displayMolecule(s.molecule)} note={viaNote(s.molecule, s.via)} onPick={() => { pick(s.molecule); }} />)}</ul>}
      {spelling.length === 0 ? null : (
        <div data-testid={`${id}-spelling`}>
          <p className="font-semibold">{t("type.didYouMean")}</p>
          <ul className="mt-1 overflow-hidden rounded-control border-2 border-foil-edge bg-paper">{spelling.map((n) => <Choice key={n} label={displayMolecule(n)} note={null} onPick={() => { pick(n); }} />)}</ul>
        </div>
      )}
      {askToChoose && !settled && q !== "" ? (
        <div className="space-y-1" data-testid={`${id}-choose`}>
          <p role="alert" className={NOTE_CAUTION}>{t("type.choose")}</p>
          <button type="button" className={BUTTON_QUIET} onClick={() => { onChange(value, "kept"); setOpen(false); }} data-testid={`${id}-keep`}>{t("type.notInList")}</button>
        </div>
      ) : null}
    </div>
  );
}
