"use client";
/**
 * @file S6 controller: search by location or PIN through the Kendra lookup (all in the
 * browser), with distinct states: idle, loading with progress, failed with retry,
 * invalid PIN, unknown PIN, nothing nearby, and results. A failed download is never
 * shown as "no Kendra found".
 */
import { useEffect, useRef, useState } from "react";
import type { StockSummary } from "@/lib/stock/summary";
import { useDataVersion } from "../common/use-data-version";
import { fetchStock } from "../stock/stock-client";
import type { StockContext } from "./KendraRow";
import { useT } from "@/lib/client/use-t";
import type { Messages, Translate } from "@/lib/i18n/t";
import { BUTTON_SECONDARY, LINK, NOTE_ALERT, NOTE_CAUTION } from "../common/ui";
import { KendraList } from "./KendraList";
import { LocateButton, requestLocation } from "./LocateButton";
import { type LookupOutcome, type LookupProgress, lookupByCoords, lookupByPin, MAX_RADIUS_KM } from "./lookup-adapter";
import { PinInput } from "./PinInput";

/** Official Jan Aushadhi Kendra locator (plain link, no branding). */
export const OFFICIAL_LOCATOR_URL = "https://janaushadhi.gov.in/locate-kendra";
const OFFICIAL_SITE = "janaushadhi.gov.in";
const BYTES_PER_KB = 1024;

/** Props for KendraFinder. */
export interface KendraFinderProps {
  readonly messages: Messages;
  readonly locale: string;
  readonly countLine: string | null;
  readonly tag: string;
  /** The exact match the page was opened from, when known (enables stock lines). */
  readonly medicine: { readonly drugCode: number; readonly generic: string } | null;
}

/** Screen state. */
type View = { readonly kind: "idle" } | { readonly kind: "loading"; readonly progress: LookupProgress | null } | { readonly kind: "done"; readonly outcome: LookupOutcome };

/** Loading line with progress when the size is known. */
function Loading({ t, progress }: { readonly t: Translate; readonly progress: LookupProgress | null }): React.JSX.Element {
  const total = progress?.totalBytes ?? null;
  return (
    <div role="status" className="space-y-2" data-testid="kendra-loading">
      <p className="text-lead font-semibold">{t("kendra.loading")}</p>
      {total === null || progress === null ? <progress className="h-3 w-full accent-ink" aria-label={t("kendra.loading")} /> : <progress className="h-3 w-full accent-ink" aria-label={t("kendra.loading")} max={total} value={progress.loadedBytes}>{`${String(Math.round(progress.loadedBytes / BYTES_PER_KB))} KB`}</progress>}
    </div>
  );
}

/** One outcome. */
function Outcome({ t, locale, outcome, retry, stock, onUseLocation }: { readonly t: Translate; readonly locale: string; readonly outcome: LookupOutcome; readonly retry: () => void; readonly stock: StockContext | null; readonly onUseLocation: () => void }): React.JSX.Element | null {
  switch (outcome.kind) {
    case "ok":
      return <KendraList t={t} locale={locale} point={outcome.point} nearest={outcome.nearest} unverified={outcome.unverifiedInArea} stock={stock} onUseLocation={onUseLocation} />;
    case "load-failed":
      return <div role="alert" className="space-y-3" data-testid="kendra-failed"><p className={NOTE_ALERT}>{t("kendra.loadFailed")}</p><button type="button" className={BUTTON_SECONDARY} onClick={retry}>{t("kendra.retry")}</button></div>;
    case "pin-unknown":
      return <p role="alert" className={NOTE_CAUTION} data-testid="kendra-pin-unknown">{t("kendra.pin.unknown")}</p>;
    case "empty":
      return (
        <div className="space-y-5">
          <p role="status" className={NOTE_CAUTION} data-testid="kendra-empty">{t("kendra.empty", { km: MAX_RADIUS_KM })}</p>
          <KendraList t={t} locale={locale} point={outcome.point} nearest={[]} unverified={outcome.unverifiedInArea} />
        </div>
      );
    case "pin-invalid":
      return null;
  }
}

/** Stock summaries for the ranked Kendras of a finished lookup, when a medicine is known. */
function useStock(view: View, medicine: KendraFinderProps["medicine"], tag: string): StockContext | null {
  const age = useDataVersion();
  const [summaries, setSummaries] = useState<{ readonly key: string; readonly list: readonly StockSummary[] } | null>(null);
  const stores = view.kind === "done" && view.outcome.kind === "ok" ? view.outcome.nearest.map((k) => k.storeCode) : [];
  const key = `${stores.join(",")}|${String(medicine?.drugCode ?? "")}`;
  useEffect(() => {
    if (medicine === null || stores.length === 0) return;
    void fetchStock(stores, [medicine.drugCode]).then((list) => { setSummaries({ key, list }); });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- key captures stores and drug
  }, [key]);
  if (medicine === null) return null;
  return { drugCode: medicine.drugCode, generic: medicine.generic, tag, dataVersion: age?.version.snapshotId ?? null, summaries: summaries?.key === key ? summaries.list : null };
}

/** The finder. */
export function KendraFinder({ messages, locale, countLine, tag, medicine }: KendraFinderProps): React.JSX.Element {
  const t = useT(messages);
  const [view, setView] = useState<View>({ kind: "idle" });
  const stock = useStock(view, medicine, tag);
  const last = useRef<(() => Promise<LookupOutcome>) | null>(null);
  const run = (lookup: (onProgress: (p: LookupProgress) => void) => Promise<LookupOutcome>): void => {
    const go = (): Promise<LookupOutcome> => lookup((progress) => { setView({ kind: "loading", progress }); });
    last.current = go;
    setView({ kind: "loading", progress: null });
    void go().then((outcome) => { setView({ kind: "done", outcome }); });
  };
  const onLocated = (lat: number, lng: number): void => { run((p) => lookupByCoords(lat, lng, p)); };
  const [geoDenied, setGeoDenied] = useState(false);
  const useLocation = (): void => { setGeoDenied(false); requestLocation(onLocated, () => { setGeoDenied(true); }); };
  const retry = (): void => { if (last.current !== null) { const go = last.current; setView({ kind: "loading", progress: null }); void go().then((outcome) => { setView({ kind: "done", outcome }); }); } };
  return (
    <div className="space-y-6 md:grid md:grid-cols-[2fr_3fr] md:items-start md:gap-10 md:space-y-0">
      <div className="space-y-6">
        {countLine === null ? null : <p className="text-body">{countLine}</p>}
        <LocateButton t={t} onLocated={onLocated} />
        <PinInput t={t} onPin={(pin) => { run((p) => lookupByPin(pin, p)); }} onInvalid={() => { setView({ kind: "idle" }); }} />
        <div className="space-y-2">
          <p className={NOTE_CAUTION} data-testid="stock-warning">{t("kendra.stockMoved")}</p>
          <a href={OFFICIAL_LOCATOR_URL} target="_blank" rel="noopener noreferrer" className={LINK}>{t("kendra.official", { site: OFFICIAL_SITE })}</a>
        </div>
      </div>
      <div aria-live="polite">
        {geoDenied ? <p role="alert" className={`${NOTE_ALERT} mb-4`}>{t("kendra.locate.denied")}</p> : null}
        {view.kind === "loading" ? <Loading t={t} progress={view.progress} /> : null}
        {view.kind === "done" ? <Outcome t={t} locale={locale} outcome={view.outcome} retry={retry} stock={stock} onUseLocation={useLocation} /> : null}
      </div>
    </div>
  );
}
