"use client";
/**
 * @file "My list" (e2, e4): every medicine the user confirmed and added this session,
 * removable one by one, and one combined slip for the pharmacist with the same print,
 * image, share and read-aloud actions. Optionally kept on this phone until cleared.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { matchInBackground } from "@/lib/client/matcher-client";
import { type MyList, useMyList } from "@/lib/client/my-list-store";
import { useT } from "@/lib/client/use-t";
import type { ListItem } from "@/lib/list/my-list";
import type { Messages, Translate } from "@/lib/i18n/t";
import { DataAgeBanner, dataLine } from "../common/DataAgeBanner";
import { BUTTON_PRIMARY, BUTTON_QUIET_DANGER, BUTTON_SECONDARY, META } from "../common/ui";
import { useDataVersion } from "../common/use-data-version";
import { SlipActions } from "../slip/SlipActions";
import { slipImageLines, slipSpeech } from "../slip/slip-content";
import { type SlipEntry, type SlipWords, slipEntry, slipShareText } from "../slip/slip-model";
import { SlipView } from "../slip/SlipView";
import { displayMolecule } from "@/lib/client/display-name";

/** Props for MyListSheet. */
export interface MyListSheetProps {
  readonly locale: string;
  readonly tag: string;
  readonly messages: Messages;
  readonly askEnglish: string;
}

/** Slip entries for the list items (re-matched in the browser; null while matching). */
function useEntries(items: readonly ListItem[], t: Translate): readonly SlipEntry[] | null {
  const [entries, setEntries] = useState<readonly SlipEntry[] | null>(null);
  useEffect(() => {
    Promise.all(items.map((item) => matchInBackground(item.reading).then(({ result }) => (result.status === "MATCH" ? result.products : [])).catch(() => [])))
      .then((matches) => { setEntries(items.map((item, i) => slipEntry(item.reading, matches[i] ?? [], (code) => t("result.drugCode", { code })))); })
      .catch(() => { setEntries([]); });
  }, [items, t]);
  return entries;
}

/** Keep-on-phone switch and clear button. */
function Storage({ t, list }: { readonly t: Translate; readonly list: MyList }): React.JSX.Element {
  return (
    <div className="no-print space-y-2 rounded-sheet bg-foil p-4">
      <label className="tap flex items-center gap-3 font-semibold">
        <input type="checkbox" className="h-6 w-6 accent-ink" checked={list.kept} onChange={(e) => { list.keep(e.target.checked); }} data-testid="list-keep" />
        {t("list.keep")}
      </label>
      <p className={META}>{t("list.keepNote")}</p>
      <button type="button" className={BUTTON_QUIET_DANGER} onClick={list.clear} data-testid="list-clear">{t("list.clear")}</button>
    </div>
  );
}

/** The list page body. */
export function MyListSheet({ locale, tag, messages, askEnglish }: MyListSheetProps): React.JSX.Element {
  const t = useT(messages);
  const list = useMyList();
  const entries = useEntries(list.items, t);
  const age = useDataVersion();
  if (!list.ready) return <p role="status">{t("common.loading")}</p>;
  if (list.items.length === 0) {
    return <div className="space-y-4" data-testid="list-empty"><p className="text-lead">{t("list.empty")}</p><div className="flex flex-col gap-3 sm:flex-row"><Link href={`/${locale}/scan`} className={BUTTON_PRIMARY}>{t("home.scan")}</Link><Link href={`/${locale}/type`} className={BUTTON_SECONDARY}>{t("type.cta")}</Link></div></div>;
  }
  const words: SlipWords = { ask: t("slip.ask"), compositionLabel: t("slip.composition"), safety: t("safety.line"), demoMarker: list.items.some((i) => i.demoId !== null) ? t("slip.demo") : null, dataLine: dataLine(t, age, tag) };
  const english = locale === "en" ? null : askEnglish;
  return (
    <div className="space-y-6">
      <DataAgeBanner t={t} age={age} tag={tag} />
      <ul className="no-print divide-y divide-foil-edge/50 rounded-sheet border-2 border-foil-edge" data-testid="list-items">
        {list.items.map((item, i) => (
          <li key={JSON.stringify(item.reading.components)} className="flex items-center justify-between gap-3 px-4 py-2">
            <span className="min-w-0 font-semibold" lang="en">{item.reading.components.map((c) => `${displayMolecule(c.molecule)} ${c.value} ${c.unit}`).join(" + ")}</span>
            <button type="button" className={BUTTON_QUIET_DANGER} aria-label={t("list.removeItem", { n: i + 1 })} onClick={() => { list.remove(i); }}>{t("confirm.remove")}</button>
          </li>
        ))}
      </ul>
      {entries === null ? <p role="status" className="text-lead">{t("common.loading")}</p> : (
        <>
          <SlipView entries={entries} ask={words.ask} askEnglish={english} compositionLabel={words.compositionLabel} safety={words.safety} demoMarker={words.demoMarker} dataLine={words.dataLine} askLabel={t("list.askPharmacist")} />
          <SlipActions t={t} locale={locale} tag={tag} shareText={slipShareText(entries, words)} speech={slipSpeech(entries, words, tag)} imageLines={slipImageLines(entries, words, english)} />
        </>
      )}
      <Storage t={t} list={list} />
    </div>
  );
}
