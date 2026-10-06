"use client";
/**
 * @file S5 MATCH sheet: the exact generic(s), drug codes, the two-strips comparison (only
 * for a real comparison), the remaining prices, fetch date in IST and an optional
 * monthly figure. Without a comparison it shows the generic price alone and the reason,
 * never a percentage.
 */
import { useState } from "react";
import { brandedPriceOf, type ReadingPrice } from "@/lib/match/reading";
import { comparePrices, formatRupees, type PriceComparison, priceForUnits } from "@/lib/match/pricing";
import type { ParsedProduct } from "@/lib/match/types";
import type { Translate } from "@/lib/i18n/t";
import { INPUT, LABEL } from "../common/ui";
import { VerdictSheet } from "../common/VerdictSheet";
import { PriceTable, unitWords } from "./PriceTable";
import { SavingsCounter } from "./SavingsCounter";

/** Longest monthly-units entry accepted (up to 9,999 units). */
const MAX_MONTHLY_DIGITS = 4;

/** Props for MatchCard. */
export interface MatchCardProps {
  readonly t: Translate;
  readonly products: readonly ParsedProduct[];
  /** Strip price exactly as confirmed on S4. */
  readonly price: ReadingPrice;
  /** True when the match relied on an "eq. to" basis rule pending pharmacist review. */
  readonly basisRuleUsed: boolean;
  readonly demo: boolean;
  readonly fetchedText: string;
  /** "Data: Jan Aushadhi list of <date> (version <snapshot>)", when known. */
  readonly dataLine?: string | null;
  /** False when the price data is too old for a saving percentage or bars (showsSavingPercent). */
  readonly showPercent?: boolean;
}

/** Message for savings kinds without a percentage. */
function savingsNote(t: Translate, kind: string): string | null {
  const keys: Record<string, Parameters<Translate>[0]> = { noSaving: "result.noSaving", priceNotListed: "result.priceNotListed", brandedPriceMissing: "result.brandMissing", notComparable: "result.notComparable" };
  const key = keys[kind];
  return key === undefined ? null : t(key);
}

/** The comparison when it is real; otherwise the generic price alone and the reason. */
function PriceBlock({ t, prices, demo, expired }: { readonly t: Translate; readonly prices: PriceComparison; readonly demo: boolean; readonly expired: boolean }): React.JSX.Element {
  const s = prices.savings;
  const per = prices.genericPerUnit;
  const branded = prices.brandedPerUnit;
  if (s.kind === "percent" && per !== null && branded !== null && !expired) {
    const one = unitWords(t, s.unit).one;
    const saving = formatRupees(s.perUnitSaving);
    return <SavingsCounter branded={branded.price} generic={per.price} unit={s.unit} unitWord={one} brandedLabel={demo ? t("result.mrp.illustrative") : t("result.mrp.printed")} genericLabel={t("result.compare.generic", { unit: one })} savingText={`${t("result.saving.label", { unit: one })}: ${saving}`} percentText={t("result.compare.percent", { percent: s.percent })} announce={t("result.compare.announce", { branded: formatRupees(branded.price), generic: formatRupees(per.price), saving, percent: s.percent, unit: one })} />;
  }
  return (
    <div className="space-y-3">
      {per === null ? null : <p><span className="block font-semibold">{t("result.compare.generic", { unit: unitWords(t, per.unit).one })}</span><span className="text-price font-extrabold text-leaf">{formatRupees(per.price)}</span></p>}
      <p className="rule rule-turmeric font-semibold" data-testid="savings-note">{expired && s.kind === "percent" ? t("result.expired") : savingsNote(t, s.kind)}</p>
    </div>
  );
}

/** The MATCH sheet. */
export function MatchCard({ t, products, price, basisRuleUsed, demo, fetchedText, dataLine = null, showPercent = true }: MatchCardProps): React.JSX.Element | null {
  const [monthly, setMonthly] = useState("");
  const [first, ...others] = products;
  if (first === undefined) {
    return null;
  }
  const prices = comparePrices(first.row, brandedPriceOf(price));
  const per = prices.genericPerUnit;
  const units = Number(monthly);
  return (
    <VerdictSheet tone="match" title={t("result.match.title")} testId="match-card">
      <div>
        <p className="text-h3 font-extrabold leading-tight" lang="en">{first.row.genericName}</p>
        <p className="mt-1 text-body">{t("result.drugCode", { code: products.map((p) => String(p.row.drugCode)).join(", ") })}</p>
      </div>
      {basisRuleUsed ? <p className="rule rule-turmeric font-semibold" data-testid="basis-rule">{t("result.basisRule")}</p> : null}
      <PriceBlock t={t} prices={prices} demo={demo} expired={!showPercent} />
      <PriceTable t={t} prices={prices} unitSize={first.row.unitSize} demo={demo} compared={prices.savings.kind === "percent" && showPercent} />
      {per === null ? null : (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="monthly" className={LABEL}>{t("result.monthly.label")}</label>
          <input id="monthly" inputMode="numeric" className={INPUT} value={monthly} onChange={(e) => { setMonthly(e.target.value.replace(/\D/gu, "").slice(0, MAX_MONTHLY_DIGITS)); }} />
          {units > 0 ? <p className="text-lead font-semibold">{t("result.monthly.value", { n: units, price: formatRupees(priceForUnits(per.price, units)) })}</p> : null}
        </div>
      )}
      <div className="space-y-1 text-body text-ink">
        <p data-testid="fetched-ist">{fetchedText}</p>
        {dataLine === null ? null : <p data-testid="data-version">{dataLine}</p>}
      </div>
      {others.length === 0 ? null : <div><p className="font-semibold">{t("result.otherPacks")}</p><ul lang="en">{others.map((p) => <li key={p.row.drugCode}>{p.row.genericName} ({p.row.unitSize})</li>)}</ul></div>}
    </VerdictSheet>
  );
}
