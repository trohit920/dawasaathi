/**
 * @file S6 results for one search: the area line and how precisely it was located, the
 * standing warnings, Kendras with unverified or weak addresses (no distance, no map),
 * then the verified Kendras ranked by straight-line distance.
 */
import { formatPinArea } from "@/lib/kendra/pin";
import type { MessageKey, Translate } from "@/lib/i18n/t";
import { BUTTON_SECONDARY, CHIP, NOTE_CAUTION } from "../common/ui";
import { KendraRow, type StockContext, UnrankedRow } from "./KendraRow";
import type { KendraResult, LookupPoint, LookupPrecision } from "./lookup-adapter";

/** Props for KendraList. */
export interface KendraListProps {
  readonly t: Translate;
  readonly locale: string;
  readonly point: LookupPoint;
  readonly nearest: readonly KendraResult[];
  readonly unverified: readonly KendraResult[];
  readonly stock?: StockContext | null;
  /** Use the phone's position instead (offered when distances are from a PIN area centre). */
  readonly onUseLocation?: (() => void) | null;
}

/** Precision label per lookup precision. */
const PRECISION: Readonly<Record<LookupPrecision, MessageKey>> = {
  pin: "kendra.precision.pin",
  "kendra-centroid": "kendra.precision.centroid",
  prefix: "kendra.precision.prefix",
  geolocation: "kendra.precision.geo",
};

/** Where the search is centred, and how precisely. */
export function AreaLine({ t, point }: { readonly t: Translate; readonly point: LookupPoint }): React.JSX.Element {
  return (
    <div className="space-y-2" data-testid="kendra-area">
      {point.pin === null ? null : <p className="text-lead font-extrabold" lang="en">{formatPinArea({ pin: point.pin, areaName: point.areaName, tehsil: point.tehsil, district: point.district })}</p>}
      <p className={`${CHIP} ${point.precision === "prefix" ? "bg-turmeric-tint" : ""}`} data-testid="kendra-precision" data-precision={point.precision}>{t(PRECISION[point.precision])}</p>
    </div>
  );
}

/** Kendras that cannot be ranked: unverified map position, or no usable address. */
function Unranked({ t, items, testId, title }: { readonly t: Translate; readonly items: readonly KendraResult[]; readonly testId: string; readonly title: string }): React.JSX.Element | null {
  if (items.length === 0) return null;
  return (
    <section className="space-y-2 rounded-sheet border-2 border-dashed border-foil-edge p-4" data-testid={testId}>
      <p className={NOTE_CAUTION}>{title}</p>
      <ul className="divide-y divide-foil-edge/40">{items.map((k) => <UnrankedRow key={k.storeCode} t={t} item={k} />)}</ul>
    </section>
  );
}

/** The results. */
export function KendraList({ t, locale, point, nearest, unverified, stock = null, onUseLocation = null }: KendraListProps): React.JSX.Element {
  const fromPin = point.precision !== "geolocation";
  const all = [...nearest, ...unverified];
  const ranked = nearest.filter((k) => k.locationStatus === "verified");
  const weak = all.filter((k) => k.locationStatus === "weak-address");
  const mislocated = all.filter((k) => k.locationStatus === "unverified");
  return (
    <div className="space-y-5">
      <AreaLine t={t} point={point} />
      {fromPin && onUseLocation !== null && ranked.length > 0 ? <button type="button" className={`${BUTTON_SECONDARY} w-full`} onClick={onUseLocation} data-testid="use-location-exact">{t("kendra.useLocationExact")}</button> : null}
      <Unranked t={t} items={mislocated} testId="unverified-kendras" title={t("kendra.unverified")} />
      <Unranked t={t} items={weak} testId="weak-kendras" title={t("kendra.weak")} />
      {ranked.length === 0 ? null : (
        <ol className="border-b border-foil-edge" data-testid="kendra-ranked">
          {ranked.map((k, i) => <KendraRow key={k.storeCode} t={t} locale={locale} item={k} rank={i + 1} stock={stock} fromPin={fromPin} />)}
        </ol>
      )}
    </div>
  );
}
