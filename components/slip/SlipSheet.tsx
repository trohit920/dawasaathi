"use client";
/**
 * @file S7 slip for the pharmacist: the request in the user's language and English,
 * the matched generic names and drug codes, the strip's composition, the data version
 * and the safety line. Printable, saveable as an image, shareable, read aloud. A slip
 * made from a demo strip carries an "illustrative demo" marker on screen, in print, in
 * the image and in the shared text. Actions appear only after the match settles.
 */
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { matchInBackground } from "@/lib/client/matcher-client";
import { useFlow } from "@/lib/client/use-flow";
import { useT } from "@/lib/client/use-t";
import { demoIdOf, matchableReading } from "@/lib/flow/scan-state";
import type { Messages } from "@/lib/i18n/t";
import type { ParsedProduct } from "@/lib/match/types";
import { CorruptFlow } from "../common/CorruptFlow";
import { DataAgeBanner, dataLine } from "../common/DataAgeBanner";
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from "../common/ui";
import { useDataVersion } from "../common/use-data-version";
import { SlipActions } from "./SlipActions";
import { slipImageLines, slipSpeech } from "./slip-content";
import { type SlipWords, slipEntry, slipShareText } from "./slip-model";
import { SlipView } from "./SlipView";
import { StockPrompt } from "../stock/StockPrompt";
import { lastVisit, type VisitedKendra } from "../stock/visited";

/** Props for SlipSheet. */
export interface SlipSheetProps {
  readonly locale: string;
  readonly tag: string;
  readonly messages: Messages;
  /** The request line in English, shown beside the translation. */
  readonly askEnglish: string;
  /** The "please help me find" line in English, used when there is no exact match. */
  readonly askHelpEnglish: string;
}

/** Exact matches for the confirmed reading, and whether matching has settled. */
function useProducts(extraction: ReturnType<typeof matchableReading>): { products: readonly ParsedProduct[]; settled: boolean } {
  const [products, setProducts] = useState<readonly ParsedProduct[]>([]);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (extraction === null) return;
    matchInBackground(extraction).then(({ result }) => { setProducts(result.status === "MATCH" ? result.products : []); }).catch(() => { setProducts([]); }).finally(() => { setSettled(true); });
  }, [extraction]);
  return { products, settled };
}

/** Subscribe stub: the remembered visit only changes in other tabs, so no subscription is needed. */
function noSubscribe(): () => void {
  return () => undefined;
}

/** The Kendra the user went to for one of these generics (browser storage; none on the server). */
function useVisit(products: readonly ParsedProduct[]): VisitedKendra | null {
  const raw = useSyncExternalStore(noSubscribe, () => JSON.stringify(lastVisit()), () => "null");
  const v = JSON.parse(raw) as VisitedKendra | null;
  return v !== null && products.some((p) => p.row.drugCode === v.drugCode) ? v : null;
}

/** The slip. */
export function SlipSheet({ locale, tag, messages, askEnglish, askHelpEnglish }: SlipSheetProps): React.JSX.Element {
  const t = useT(messages);
  const { state, ready, corrupt, dispatch } = useFlow();
  const extraction = matchableReading(state);
  const { products, settled } = useProducts(extraction);
  const age = useDataVersion();
  const visit = useVisit(products);
  if (!ready) return <p role="status">{t("common.loading")}</p>;
  if (corrupt) return <CorruptFlow t={t} locale={locale} onRestart={() => { dispatch({ type: "RESET" }); }} />;
  if (extraction === null) {
    return <div className="space-y-4"><p className="text-lead">{t("confirm.empty")}</p><div className="flex flex-col gap-3 sm:flex-row"><Link href={`/${locale}/demo`} className={BUTTON_PRIMARY}>{t("home.demo")}</Link><Link href={`/${locale}/type`} className={BUTTON_SECONDARY}>{t("type.cta")}</Link></div></div>;
  }
  const entries = [slipEntry(extraction, products, (code) => t("result.drugCode", { code }))];
  const matched = products.length > 0;
  const words: SlipWords = { ask: matched ? t("slip.ask") : t("slip.askHelp"), compositionLabel: t("slip.composition"), safety: t("safety.line"), demoMarker: demoIdOf(state) === null ? null : t("slip.demo"), dataLine: dataLine(t, age, tag) };
  const english = locale === "en" ? null : matched ? askEnglish : askHelpEnglish;
  return (
    <div className="space-y-6">
      <DataAgeBanner t={t} age={age} tag={tag} />
      <SlipView entries={entries} ask={words.ask} askEnglish={english} compositionLabel={words.compositionLabel} safety={words.safety} demoMarker={words.demoMarker} dataLine={words.dataLine} />
      {visit === null ? null : <div className="no-print"><StockPrompt t={t} locale={locale} storeCode={visit.storeCode} drugCode={visit.drugCode} generic={visit.generic} dataVersion={age?.version.snapshotId ?? null} /></div>}
      {settled ? <SlipActions t={t} locale={locale} tag={tag} shareText={slipShareText(entries, words)} speech={slipSpeech(entries, words, tag)} imageLines={slipImageLines(entries, words, english)} /> : <p role="status" className="no-print text-lead">{t("common.loading")}</p>}
    </div>
  );
}
