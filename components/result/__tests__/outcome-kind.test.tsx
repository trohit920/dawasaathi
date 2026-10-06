/**
 * @file Result card selection, including a correct total-only injection strip (R5-m1).
 */
import { expect, test } from "vitest";
import { matchExtraction } from "@/lib/match/match";
import { comp, SAMPLE_INDEX, strip } from "@/lib/match/__tests__/helpers";
import { InvalidInputReason } from "@/lib/match/types";
import { outcomeKind } from "../outcome-kind";

test("a correct total-only injection strip is 'cannot confirm', not 'please correct'", () => {
  const result = matchExtraction(strip([comp("Cefuroxime", null, "1500", "mg")], "Injection"), SAMPLE_INDEX);
  expect(result).toMatchObject({ status: "INVALID_INPUT", reason: InvalidInputReason.VolumeBasisMissing });
  expect(outcomeKind(result)).toBe("cannotVerify");
});

test.each([
  [{ status: "INVALID_INPUT", reason: InvalidInputReason.InvalidStrength, detail: "x" } as const, "invalid"],
  [{ status: "CANNOT_VERIFY" } as const, "cannotVerify"],
  [{ status: "NOT_IN_CATALOGUE" } as const, "notInCatalogue"],
])("outcomeKind(%j) = %s", (result, kind) => {
  expect(outcomeKind(result)).toBe(kind);
});
