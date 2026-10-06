/**
 * @file S4 read-only row for one ingredient: every field the matcher reads is shown
 * (molecule, salt form, strength and per-volume, "eq. to" basis, release).
 */
import { basisOf, eqToUnusual, type ReadingComponent } from "@/lib/match/reading";
import type { Translate } from "@/lib/i18n/t";
import { BUTTON_SECONDARY, BUTTON_SMALL } from "../common/ui";
import { RELEASE_LABEL } from "./options";
import { displayMolecule } from "@/lib/client/display-name";

/** Props for ComponentRow. */
export interface ComponentRowProps {
  readonly index: number;
  readonly component: ReadingComponent;
  readonly t: Translate;
  readonly flagged: boolean;
  readonly onEdit: () => void;
  /** The user states the matched strength is correct (clears an unusual-ratio flag). */
  readonly onConfirmMatched?: () => void;
}

/** Strength text of the salt as printed, with any per-volume basis. */
export function strengthText(c: ReadingComponent): string {
  return `${c.value} ${c.unit}${c.perVolumeMl === null ? "" : ` / ${c.perVolumeMl} ml`}`;
}

/** Plain sentence for the matched strength: what the salt amount equals, and that we match that. */
export function matchedText(c: ReadingComponent, t: Translate): string {
  if (c.eqTo === null) return strengthText(c);
  const per = c.perVolumeMl === null ? "" : ` / ${c.perVolumeMl} ml`;
  const values = { salt: `${c.value} ${c.unit}${per}`, eq: `${c.eqTo.value} ${c.eqTo.unit}${per}` };
  return basisOf(c) === "elemental" ? t("confirm.basis.elemental", values) : t("confirm.basis.base", values);
}

/** Release label (immediate release is "not stated"). */
export function releaseText(c: ReadingComponent, t: Translate): string {
  return RELEASE_LABEL[c.release] === "" ? t("confirm.release.none") : RELEASE_LABEL[c.release];
}

/** The unusual-ratio (or changed-salt) flag with the explicit check button. */
export function EqCheck({ c, t, onConfirm }: { readonly c: ReadingComponent; readonly t: Translate; readonly onConfirm: (() => void) | undefined }): React.JSX.Element | null {
  if (c.eqTo === null) return null;
  const text = eqToUnusual(c) ? t("confirm.eqTo.unusual", { eq: `${displayMolecule(c.eqTo.molecule)} ${c.eqTo.value} ${c.eqTo.unit}`, salt: `${c.value} ${c.unit}` }) : t("confirm.eqTo.unchecked");
  return (
    <div role="alert" className="rule rule-turmeric my-3 space-y-3 rounded-control bg-turmeric-tint py-3 pr-3" data-testid="eq-unchecked">
      <p className="font-semibold text-ink">{text}</p>
      {onConfirm === undefined ? null : <button type="button" className={`${BUTTON_SECONDARY} w-full text-body`} onClick={onConfirm}>{t("confirm.eqTo.ok", { eq: `${displayMolecule(c.eqTo.molecule)} ${c.eqTo.value} ${c.eqTo.unit}` })}</button>}
    </div>
  );
}

/** One ingredient, read-only: name, strength as printed, matched basis, release. */
export function ComponentRow({ index, component: c, t, flagged, onEdit, onConfirmMatched }: ComponentRowProps): React.JSX.Element {
  return (
    <li className={`px-4 py-4 md:px-5 ${flagged ? "bg-turmeric-tint" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-meta font-semibold text-ink-soft">{t("confirm.component", { n: index + 1 })}</p>
          <p className="text-h3 font-extrabold capitalize leading-tight" lang="en"><span data-field="molecule">{displayMolecule(c.molecule)}</span>{c.saltForm === null ? null : <span data-field="salt">{` ${c.saltForm}`}</span>}</p>
        </div>
        <button type="button" onClick={onEdit} className={`${BUTTON_SMALL} shrink-0`}>{t("confirm.edit")}</button>
      </div>
      <p className="mt-2 text-lead font-semibold" lang="en"><span data-field="value">{c.value}</span> <span data-field="unit">{c.unit}</span>{c.perVolumeMl === null ? null : <span data-field="per">{` / ${c.perVolumeMl} ml`}</span>}</p>
      {c.eqTo === null ? null : <p className="mt-2 rounded-control bg-paper px-3 py-2 font-semibold text-leaf-deep" data-field="basis">{matchedText(c, t)}</p>}
      <p className="mt-2 text-body text-ink" data-field="release">{t("confirm.release.row", { text: releaseText(c, t) })}</p>
      {c.eqTo !== null && !c.eqToChecked ? <EqCheck c={c} t={t} onConfirm={onConfirmMatched} /> : null}
      {flagged ? <p className="rule rule-turmeric mt-2 font-semibold text-ink">{t("confirm.hint.check")}</p> : null}
    </li>
  );
}
