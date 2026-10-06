/**
 * @file The Kendra the user last asked directions to, with the medicine they were looking
 * for, so the slip can ask "Did this Kendra have it?" after the visit. sessionStorage
 * only (gone when the tab closes); every access is wrapped because storage can throw.
 */

/** What is remembered. */
export interface VisitedKendra {
  readonly storeCode: string;
  readonly drugCode: number;
  readonly generic: string;
}

const KEY = "dawasaathi.visited-kendra.v1";

/** Remember a visit. */
export function rememberVisit(visit: VisitedKendra): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(visit));
  } catch {
    // Storage blocked: the slip simply does not ask.
  }
}

/** The remembered visit, or null. */
export function lastVisit(): VisitedKendra | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    const v = raw === null ? null : (JSON.parse(raw) as Partial<VisitedKendra>);
    return v !== null && typeof v.storeCode === "string" && typeof v.drugCode === "number" && typeof v.generic === "string" ? { storeCode: v.storeCode, drugCode: v.drugCode, generic: v.generic } : null;
  } catch {
    return null;
  }
}
