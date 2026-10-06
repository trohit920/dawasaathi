/**
 * @file S5 price table: generic per-unit and for-30 prices, pack price, and the
 * branded MRP labelled as printed or illustrative. When the two-strips comparison is
 * shown it already carries the per-unit prices and the MRP label, so those rows are
 * left out here (each figure appears once). Money is shown from exact paise.
 */
import type { PriceComparison, UnitKind } from "@/lib/match/pricing";
import { formatRupees, priceForUnits } from "@/lib/match/pricing";
import { rational } from "@/lib/match/rational";
import type { Translate } from "@/lib/i18n/t";

/** Units in the "for 30 units" example line (matches the message key). */
const EXAMPLE_UNITS = 30;

/** Props for PriceTable. */
export interface PriceTableProps {
  readonly t: Translate;
  readonly prices: PriceComparison;
  readonly unitSize: string;
  readonly demo: boolean;
  /** True when the two-strips comparison above shows the per-unit prices. */
  readonly compared: boolean;
}

/** Unit words for a unit kind. */
export function unitWords(t: Translate, unit: UnitKind): { one: string; many: string } {
  if (unit === "unit") {
    return { one: t("unit.unit"), many: t("unit.units") };
  }
  const word = unit === "ml" ? t("unit.ml") : t("unit.g");
  return { one: word, many: word };
}

/** A table row. */
function Row({ label, value }: { readonly label: string; readonly value: string }): React.JSX.Element {
  return <tr className="border-t border-foil-edge/40"><th scope="row" className="py-2.5 pr-3 text-left font-semibold">{label}</th><td className="py-2.5 text-right text-lead whitespace-nowrap">{value}</td></tr>;
}

/** The price table. */
export function PriceTable({ t, prices, unitSize, demo, compared }: PriceTableProps): React.JSX.Element {
  const per = prices.genericPerUnit;
  const words = per === null ? null : unitWords(t, per.unit);
  const pack = prices.genericPackPaise === null ? t("result.priceNotListed") : formatRupees(rational(prices.genericPackPaise));
  return (
    <table className="w-full text-body">
      <tbody>
        {per !== null && words !== null && !compared ? <Row label={t("result.perUnit", { unit: words.one })} value={formatRupees(per.price)} /> : null}
        {per !== null && words !== null ? <Row label={t("result.for30", { units: words.many })} value={formatRupees(priceForUnits(per.price, EXAMPLE_UNITS))} /> : null}
        <Row label={t("result.pack", { size: unitSize, price: "" }).replace(/,\s*$/u, "")} value={pack} />
        {prices.brandedPerUnit === null || compared ? null : <Row label={demo ? t("result.mrp.illustrative") : t("result.mrp.printed")} value={`${formatRupees(prices.brandedPerUnit.price)} / ${unitWords(t, prices.brandedPerUnit.unit).one}`} />}
      </tbody>
    </table>
  );
}
