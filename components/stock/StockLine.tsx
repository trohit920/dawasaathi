/**
 * @file The stock line on a Kendra row (contract section 3): official data with source
 * and date, or user reports (labelled as such), or the standing "Stock not guaranteed".
 * A label only: rows are never reordered by it.
 */
import type { MessageKey, Translate } from "@/lib/i18n/t";
import { stockLine } from "@/lib/stock/display";
import type { StockSummary } from "@/lib/stock/summary";

/** Rule colour per tone: leaf for in stock, red line for out, turmeric otherwise. */
const RULE: Readonly<Record<string, string>> = { "official-in": "rule-leaf", "community-found": "rule-leaf", "official-out": "", "community-not-found": "" };

/** The line. */
export function StockLineView({ t, summary, tag }: { readonly t: Translate; readonly summary: StockSummary | null; readonly tag: string }): React.JSX.Element {
  const line = stockLine(summary, new Date(), tag);
  return (
    <p className={`rule mt-1 font-semibold ${RULE[line.tone] ?? "rule-turmeric"}`} data-testid="stock-line" data-tone={line.tone}>
      {t(line.messageKey as MessageKey, line.params)}
      {line.followKey === null ? null : <span className="block font-normal">{t(line.followKey)}</span>}
    </p>
  );
}
