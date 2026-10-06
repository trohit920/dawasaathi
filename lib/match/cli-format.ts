/**
 * @file Pure output shaping for the matcher CLI: product rows are reduced to drug codes,
 * and outcomes without a product (CANNOT_VERIFY, NOT_IN_CATALOGUE) carry the status only.
 */
import type { MatchResult } from "./types";

/** Render a match result as the CLI's output object (product rows reduced to drug codes). */
export function resultToLine(id: string, result: MatchResult): Record<string, unknown> {
  switch (result.status) {
    case "MATCH":
      return { id, status: result.status, drugCodes: result.products.map((p) => p.row.drugCode) };
    case "NO_SAFE_MATCH":
      return { id, status: result.status, reason: result.reason, reasons: result.reasons };
    case "INVALID_INPUT":
      return { id, status: result.status, reason: result.reason };
    case "NOT_IN_CATALOGUE":
    case "CANNOT_VERIFY":
      return { id, status: result.status };
  }
}
