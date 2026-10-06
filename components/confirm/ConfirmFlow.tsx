"use client";
/**
 * @file S4: "Is this what your strip says?" Shows every ingredient, lets the user
 * correct anything, and only then confirms. No match is computed on this screen.
 */
import { CorruptFlow } from "../common/CorruptFlow";
import Link from "next/link";
import { useEffect, useState } from "react";
import { moleculeSuggestions } from "@/lib/client/matcher-client";
import { useT } from "@/lib/client/use-t";
import type { MessageKey, Messages, Translate } from "@/lib/i18n/t";
import { InvalidInputReason } from "@/lib/match/types";
import { DemoBadge } from "../common/DemoBadge";
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from "../common/ui";
import { ConfirmAside } from "./ConfirmAside";
import { ComponentEditor } from "./ComponentEditor";
import { ComponentRow } from "./ComponentRow";
import { ConfirmActions } from "./ConfirmActions";
import { DosageField, PriceFields } from "./ReadingFields";
import { useConfirm } from "./use-confirm";

/** Props for ConfirmFlow. */
export interface ConfirmFlowProps {
  readonly locale: string;
  readonly messages: Messages;
}

/** Molecule suggestions from the catalogue (loaded once). */
function useMolecules(): readonly string[] {
  const [molecules, setMolecules] = useState<readonly string[]>([]);
  useEffect(() => {
    moleculeSuggestions().then(setMolecules).catch(() => { setMolecules([]); });
  }, []);
  return molecules;
}

/** Empty state: nothing to confirm yet. */
function Empty({ locale, t }: { readonly locale: string; readonly t: Translate }): React.JSX.Element {
  return (
    <div className="space-y-4" data-testid="confirm-empty">
      <p className="text-lead">{t("confirm.empty")}</p>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap"><Link href={`/${locale}/scan`} className={BUTTON_PRIMARY}>{t("home.scan")}</Link><Link href={`/${locale}/type`} className={BUTTON_SECONDARY}>{t("type.cta")}</Link><Link href={`/${locale}/demo`} className={BUTTON_SECONDARY}>{t("home.demo")}</Link></div>
    </div>
  );
}

/** Reserved height while loading, so the reading does not push content down (CLS). */
const RESERVED = "min-h-[34rem]";

/** Placeholder rows shaped like the reading. */
function Skeleton({ label }: { readonly label: string }): React.JSX.Element {
  return (
    <div className={RESERVED} aria-busy="true" data-testid="confirm-skeleton">
      <p className="sr-only" role="status">{label}</p>
      <div className="h-80 rounded-sheet bg-foil" />
      <div className="mt-8 h-14 rounded-control bg-foil" />
    </div>
  );
}

/** Why confirmation is blocked, by problem. */
const BLOCKED_MESSAGE: Partial<Record<InvalidInputReason, MessageKey>> = {
  [InvalidInputReason.EqToInconsistent]: "confirm.eqTo.inconsistent",
  [InvalidInputReason.EqToUnchecked]: "confirm.eqTo.unchecked",
  [InvalidInputReason.DosageFormMissing]: "confirm.dosage.choose",
};

/** The confirm screen. */
export function ConfirmFlow({ locale, messages }: ConfirmFlowProps): React.JSX.Element {
  const t = useT(messages);
  const { ready, corrupt, restart, reading, setReading, hintFields, problems, demoId, confirm, setComponent, addComponent } = useConfirm(locale);
  const [editing, setEditing] = useState<number | null>(null);
  const [wrong, setWrong] = useState(false);
  const molecules = useMolecules();
  if (!ready) {
    return <Skeleton label={t("common.loading")} />;
  }
  if (corrupt) {
    return <CorruptFlow t={t} locale={locale} onRestart={restart} />;
  }
  if (reading === null) {
    return <Empty locale={locale} t={t} />;
  }
  const flagged = (field: string): boolean => hintFields.some((f) => f === field || f.startsWith(`${field}.`)) || problems.some((p) => p.field === field);
  return (
    <div className={`${RESERVED} md:grid md:grid-cols-[7fr_5fr] md:gap-10`}>
      <div>
      {demoId === null ? null : <div className="mb-4"><DemoBadge text={t("demo.badge")} /></div>}
      <div className="overflow-hidden rounded-sheet bg-foil">
      <ul className="perforated-list" data-field="component-list">
        {reading.components.map((c, i) => (editing === i
          ? <ComponentEditor key={`e${String(i)}`} index={i} component={c} t={t} onChange={(patch) => { setComponent(i, patch); }} onDone={() => { setEditing(null); }} onRemove={() => { setComponent(i, null); setEditing(null); }} />
          : <ComponentRow key={`r${String(i)}`} index={i} component={c} t={t} flagged={flagged(`components.${String(i)}`)} onEdit={() => { setEditing(i); }} onConfirmMatched={() => { setComponent(i, { eqToChecked: true }); }} />))}
      </ul>
      <datalist id="molecule-list">{molecules.map((m) => <option key={m} value={m} />)}</datalist>
      <DosageField reading={reading} t={t} onChange={setReading} flagged={flagged} locale={locale} />
      </div>
      <PriceFields reading={reading} t={t} onChange={setReading} flagged={flagged} />
      {problems[0] === undefined ? null : <p role="status" className="rule mt-6 font-semibold text-ink" data-testid="confirm-blocked">{t(BLOCKED_MESSAGE[problems[0].reason] ?? "confirm.hint.check")}</p>}
      <ConfirmActions t={t} onConfirm={confirm} canConfirm={reading.components.length > 0 && editing === null && problems.length === 0} onAdd={() => { setEditing(addComponent()); }} wrong={wrong} onWrong={() => { setWrong(true); }} />
      </div>
      <ConfirmAside demoId={demoId} />
    </div>
  );
}
