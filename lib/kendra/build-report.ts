/**
 * @file Kendra build report (pure): counts of ranked and unranked Kendras by reason,
 * address quality (a4: weak addresses, short addresses, 0,0 and missing coordinates),
 * and the India Post districts and points distrusted by the cross-source check.
 */
import { isWeakAddress, type RowStatus, type SourceKendra } from "./data";
import type { DistrictCheck } from "./district-check";

/** Addresses shorter than this many characters are counted as short (often just a locality). */
export const SHORT_ADDRESS_CHARS = 15;
const KM_DECIMALS = 1;

/** The report written to public/data/kendras/build-report.json. */
export interface KendraBuildReport {
  readonly total: number;
  readonly ranked: number;
  readonly unranked: Readonly<Record<string, number>>;
  readonly addressQuality: { readonly weak: number; readonly shortUnder15: number; readonly zeroCoordinates: number; readonly missingCoordinates: number; readonly invalidCoordinates: number };
  readonly directoryCrossCheck: { readonly distrustedDistricts: readonly { readonly district: string; readonly distanceKm: number; readonly directoryPins: number; readonly kendras: number }[]; readonly distrustedPins: number };
}

/** Build the report. */
export function kendraBuildReport(rows: readonly SourceKendra[], statuses: readonly RowStatus[], check: DistrictCheck): KendraBuildReport {
  const unranked: Record<string, number> = {};
  for (const s of statuses) if (!s.ranked) unranked[s.reason] = (unranked[s.reason] ?? 0) + 1;
  const trimmed = (r: SourceKendra): string => r.kendraAddress.trim();
  return {
    total: rows.length,
    ranked: statuses.filter((s) => s.ranked).length,
    unranked: Object.fromEntries(Object.entries(unranked).sort(([a], [b]) => (a < b ? -1 : 1))),
    addressQuality: {
      weak: rows.filter((r) => isWeakAddress(r.kendraAddress)).length,
      shortUnder15: rows.filter((r) => trimmed(r).length < SHORT_ADDRESS_CHARS).length,
      zeroCoordinates: rows.filter((r) => r.latitude === 0 && r.longitude === 0).length,
      missingCoordinates: rows.filter((r) => r.coordStatus === "missing").length,
      invalidCoordinates: rows.filter((r) => r.coordStatus === "invalid").length,
    },
    directoryCrossCheck: {
      distrustedDistricts: check.districts.map((d) => ({ district: d.key, distanceKm: Number(d.distanceKm.toFixed(KM_DECIMALS)), directoryPins: d.directoryPins, kendras: d.kendras })),
      distrustedPins: check.points.size,
    },
  };
}
