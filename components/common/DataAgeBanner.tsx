/**
 * @file Data-age banner (stale or expired price data) and the data version line, per
 * .dev/contracts/data-freshness.md. Dates are shown in IST.
 */
import type { Translate } from "@/lib/i18n/t";
import { formatIstDate } from "@/lib/time/ist";
import { NOTE_CAUTION } from "./ui";
import type { DataAge } from "./use-data-version";

/** "Prices are from <date>, <n> days ago. They may have changed." when not fresh. */
export function DataAgeBanner({ t, age, tag }: { readonly t: Translate; readonly age: DataAge | null; readonly tag: string }): React.JSX.Element | null {
  if (age === null || age.state === "fresh") return null;
  const text = age.ageDays === null ? t("result.expired") : t("data.stale", { date: formatIstDate(age.version.fetchedAtUtc, tag), n: age.ageDays });
  return <p role="status" className={NOTE_CAUTION} data-testid="data-age-banner" data-state={age.state}>{text}</p>;
}

/** "Data: Jan Aushadhi list of <date> (version <snapshot>)". */
export function dataLine(t: Translate, age: DataAge | null, tag: string): string | null {
  return age === null ? null : t("data.version", { date: formatIstDate(age.version.fetchedAtUtc, tag), version: age.version.snapshotId });
}
