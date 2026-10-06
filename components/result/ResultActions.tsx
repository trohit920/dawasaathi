"use client";
/**
 * @file S5 follow-up actions. Only an exact match makes "find nearby Kendras" the primary
 * action and offers "add to my list"; without one the slip for the pharmacist is primary,
 * so the app never nudges people to a store for a product it could not match. Every
 * result offers "report a wrong result".
 */
import Link from "next/link";
import { useState } from "react";
import { useMyList } from "@/lib/client/my-list-store";
import type { AddOutcome, ListItem } from "@/lib/list/my-list";
import type { MessageKey, Translate } from "@/lib/i18n/t";
import { BUTTON_PRIMARY, BUTTON_SECONDARY, LINK } from "../common/ui";

/** Props for ResultActions. */
export interface ResultActionsProps {
  readonly t: Translate;
  readonly locale: string;
  readonly confirmHref: string;
  readonly matched: boolean;
  /** True when the medicine can go on My list (exact match, no safe match, or cannot verify). */
  readonly listable: boolean;
  /** The confirmed reading, for "add to my list" (null while loading). */
  readonly item: ListItem | null;
  /** Link to the report form with this result's kind and drug codes; null until the result is known. */
  readonly reportHref: string | null;
  /** Kendras link (with the matched medicine when there is one). */
  readonly kendrasHref: string;
}

/** Status message per add outcome. */
const ADDED: Readonly<Record<AddOutcome, MessageKey>> = { added: "list.added", duplicate: "list.duplicate", full: "list.full" };

/** "Add to my list" with its status line. */
function AddToList({ t, locale, item }: { readonly t: Translate; readonly locale: string; readonly item: ListItem }): React.JSX.Element {
  const list = useMyList();
  const [outcome, setOutcome] = useState<AddOutcome | null>(null);
  return (
    <div className="space-y-2">
      <button type="button" className={`${BUTTON_SECONDARY} w-full`} data-testid="list-add" disabled={!list.ready} onClick={() => { setOutcome(list.add(item)); }}>{t("list.add")}</button>
      <p role="status" className="font-semibold empty:hidden">{outcome === null ? null : t(ADDED[outcome])}{outcome === null ? null : " "}{outcome === null ? null : <Link href={`/${locale}/list`} className="underline underline-offset-4">{t("list.open")}</Link>}</p>
    </div>
  );
}

/** The actions. */
export function ResultActions({ t, locale, confirmHref, matched, listable, item, reportHref, kendrasHref }: ResultActionsProps): React.JSX.Element {
  const kendras = <Link key="k" href={kendrasHref} className={matched ? BUTTON_PRIMARY : BUTTON_SECONDARY} data-testid="action-kendras">{t("result.kendras")}</Link>;
  const slip = <Link key="s" href={`/${locale}/slip`} className={matched ? BUTTON_SECONDARY : BUTTON_PRIMARY} data-testid="action-slip">{t("result.slip")}</Link>;
  return (
    <div className="no-print space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {matched ? [kendras, slip] : [slip, kendras]}
      </div>
      {listable && item !== null ? <AddToList t={t} locale={locale} item={item} /> : null}
      <div className="flex flex-wrap gap-x-6">
        <Link href={confirmHref} className={LINK}>{t("result.backToConfirm")}</Link>
        {reportHref === null ? null : <Link href={reportHref} className={LINK} data-testid="report-link">{t("report.cta")}</Link>}
      </div>
    </div>
  );
}
