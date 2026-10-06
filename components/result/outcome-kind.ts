/**
 * @file Which result card a match outcome gets (pure). A reading the user cannot fix
 * (a total-only liquid or injection strength, which the list states per ml) is shown as
 * "cannot confirm", not "please correct": the user's details may well be right.
 */
import { InvalidInputReason, type MatchResult } from "@/lib/match/types";

/** Result card kinds. */
export type OutcomeKind = "match" | "noSafeMatch" | "notInCatalogue" | "cannotVerify" | "invalid";

/** Invalid-input reasons that are not the user's mistake. */
const NOT_USER_FIXABLE: ReadonlySet<InvalidInputReason> = new Set([InvalidInputReason.VolumeBasisMissing]);

/** Card kind for a result. */
export function outcomeKind(result: MatchResult): OutcomeKind {
  switch (result.status) {
    case "MATCH":
      return "match";
    case "NO_SAFE_MATCH":
      return "noSafeMatch";
    case "NOT_IN_CATALOGUE":
      return "notInCatalogue";
    case "CANNOT_VERIFY":
      return "cannotVerify";
    case "INVALID_INPUT":
      return NOT_USER_FIXABLE.has(result.reason) ? "cannotVerify" : "invalid";
  }
}
