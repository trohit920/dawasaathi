"use client";
/**
 * @file One Kendra in the S6 list. Ranked rows show the rank, "about X km in a straight
 * line", the address, the store code to quote, directions and a report link. Unranked
 * rows (unverified position or weak address) show district, state and PIN prominently,
 * with no distance and no map.
 */
import Link from "next/link";
import { useState } from "react";
import type { Translate } from "@/lib/i18n/t";
import { LINK, META } from "../common/ui";
import { distanceLabel } from "@/lib/kendra/distance-label";
import type { StockSummary } from "@/lib/stock/summary";
import { StockLineView } from "../stock/StockLine";
import { StockPrompt } from "../stock/StockPrompt";
import { rememberVisit } from "../stock/visited";
import type { KendraResult } from "./lookup-adapter";

/** District, state and PIN as one line. */
function place(k: KendraResult): string {
  return [k.district, k.state, k.pin].filter((p) => p !== "").join(", ");
}

/** Medicine context when the Kendras page was opened from an exact match. */
export interface StockContext {
  readonly drugCode: number;
  readonly generic: string;
  readonly tag: string;
  readonly dataVersion: string | null;
  /** Summaries for the listed Kendras (null while loading). */
  readonly summaries: readonly StockSummary[] | null;
}

/** A ranked, verified Kendra. */
export function KendraRow({ t, locale, item: k, rank, stock, fromPin }: { readonly t: Translate; readonly locale: string; readonly item: KendraResult; readonly rank: number; readonly stock: StockContext | null; readonly fromPin: boolean }): React.JSX.Element {
  const [visited, setVisited] = useState(false);
  const label = distanceLabel(k.distanceKm ?? 0);
  const under = label.key === "kendra.distance.under1";
  const spoken = fromPin ? (under ? t("kendra.distanceFromPin.under1") : t("kendra.distanceFromPin", { km: label.km })) : (under ? t("kendra.distance.under1") : t("kendra.distance", { km: label.km }));
  return (
    <li className="grid grid-cols-[2rem_6.5rem_1fr] gap-x-3 border-t border-foil-edge py-4 md:grid-cols-[2rem_9rem_1fr]">
      <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-pocket bg-foil font-extrabold">{rank}</span>
      <p data-testid="kendra-distance">
        <span aria-hidden="true" className={`block font-extrabold ${under ? "text-lead leading-tight" : "whitespace-nowrap text-[1.625rem] leading-none md:text-h3"}`}>{under ? t("kendra.under1Short") : `${label.km} km`}</span>
        <span aria-hidden="true" className="mt-1 block text-meta text-ink-soft">{fromPin ? t("kendra.fromPinShort") : t("kendra.straight")}</span>
        <span className="sr-only">{spoken}</span>
      </p>
      <div className="min-w-0">
        <p className="text-lead font-semibold leading-snug" lang="en">{k.address}</p>
        <p className="text-body" lang="en">{place(k)}</p>
        <p className={META} data-testid="kendra-code" data-code={k.storeCode}>{t("kendra.code", { code: k.storeCode })}</p>
        {k.possiblyClosed ? <p className="rule rule-turmeric mt-1 font-semibold">{t("kendra.moved")}</p> : null}
        {stock === null ? null : <StockLineView t={t} tag={stock.tag} summary={stock.summaries?.find((s) => s.storeCode === k.storeCode && s.drugCode === stock.drugCode) ?? null} />}
        <div className="flex flex-wrap gap-x-5">
          {k.directionsUrl === null ? null : <a href={k.directionsUrl} target="_blank" rel="noopener noreferrer" className={LINK} onClick={() => { if (stock !== null) { rememberVisit({ storeCode: k.storeCode, drugCode: stock.drugCode, generic: stock.generic }); setVisited(true); } }}>{t("kendra.directions")}</a>}
          {k.businessPhone === null ? null : <a href={`tel:${k.businessPhone}`} className={LINK}>{t("stock.call")}</a>}
          <Link href={`/${locale}/report?kind=KENDRA&store=${encodeURIComponent(k.storeCode)}`} className={`${LINK} text-meta font-normal text-ink-soft`}>{t("kendra.report")}</Link>
        </div>
        {stock === null || !visited ? null : <StockPrompt t={t} locale={locale} storeCode={k.storeCode} drugCode={stock.drugCode} generic={stock.generic} dataVersion={stock.dataVersion} />}
      </div>
    </li>
  );
}

/** A Kendra that is never ranked: district, state and PIN first, no distance. */
export function UnrankedRow({ t, item: k }: { readonly t: Translate; readonly item: KendraResult }): React.JSX.Element {
  return (
    <li className="py-2">
      <p className="text-lead font-extrabold" lang="en">{place(k)}</p>
      {k.address === "" ? null : <p lang="en">{k.address}</p>}
      <p className={META}>{t("kendra.code", { code: k.storeCode })}</p>
    </li>
  );
}
