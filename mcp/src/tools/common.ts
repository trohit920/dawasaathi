/**
 * @file Text shared by every tool result: safety line, attribution and fetch date.
 */
import type { ServerData } from "../data";

/** Safety line on every result. */
export const SAFETY_LINE = "Confirm with your doctor or pharmacist before switching.";
/** Attribution and independence notice on every result. */
export const ATTRIBUTION = "Source: Jan Aushadhi public product and Kendra lists. Independent project, not affiliated with PMBI or the Government of India.";

/** Provenance fields added to every structured result. */
export interface Provenance {
  readonly safety: string;
  readonly attribution: string;
  readonly fetchedAtUtc: string;
}

/** Provenance for the loaded data. */
export function provenance(data: ServerData): Provenance {
  return { safety: SAFETY_LINE, attribution: ATTRIBUTION, fetchedAtUtc: data.catalogue.fetchedAtUtc };
}

/** Footer appended to every text result. */
export function footer(p: Provenance): string {
  return `\n\n${p.safety}\n${p.attribution}\nData fetched ${p.fetchedAtUtc} (UTC).`;
}

/** Shared read-only annotations. */
export const READ_ONLY = { readOnlyHint: true, openWorldHint: false, destructiveHint: false, idempotentHint: true } as const;
