/**
 * @file Report model: query parsing, request body, status handling, mailto fallback.
 */
import { expect, test } from "vitest";
import { MAX_NOTE, mailtoFallback, reportBody, reportContext, stateForStatus } from "../report-model";

const META = { dataVersion: "20261004T151713Z", locale: "en", source: "demo" } as const;

test.each([
  [{}, { kind: "MATCH", drugCodes: [], storeCode: null }],
  [{ kind: "NO_SAFE_MATCH", codes: "23,abc,417" }, { kind: "NO_SAFE_MATCH", drugCodes: [23, 417], storeCode: null }],
  [{ kind: "KENDRA", store: "PMBJK00123" }, { kind: "KENDRA", drugCodes: [], storeCode: "PMBJK00123" }],
  [{ kind: "KENDRA", store: "<script>" }, { kind: "KENDRA", drugCodes: [], storeCode: null }],
  [{ kind: "MATCH", store: "PMBJK00123" }, { kind: "MATCH", drugCodes: [], storeCode: null }],
  [{ kind: "BOGUS" }, { kind: "MATCH", drugCodes: [], storeCode: null }],
])("reportContext(%j)", (query, want) => {
  expect(reportContext(query)).toEqual(want);
});

test("body trims and caps the note, omits empty fields", () => {
  const ctx = reportContext({ kind: "MATCH", codes: "23" });
  expect(reportBody(ctx, "wrong-price", "   ", META)).toEqual({ resultKind: "MATCH", drugCodes: [23], reason: "wrong-price", ...META });
  expect(reportBody(ctx, "other", "x".repeat(MAX_NOTE + 10), META).note).toHaveLength(MAX_NOTE);
});

test.each([[202, "sent"], [400, "invalid"], [429, "rate-limited"], [404, "fallback"], [503, "fallback"], [500, "fallback"]] as const)("status %i -> %s", (status, state) => {
  expect(stateForStatus(status)).toBe(state);
});

test("mailto fallback needs an e-mail address and carries the same fields", () => {
  const body = reportBody(reportContext({ kind: "KENDRA", store: "K1" }), "wrong-location", "", META);
  expect(mailtoFallback(null, "s", body)).toBeNull();
  expect(mailtoFallback("Officer, Delhi", "s", body)).toBeNull();
  const link = mailtoFallback("grievance@example.org", "Report", body) ?? "";
  expect(link.startsWith("mailto:grievance%40example.org?subject=Report&body=")).toBe(true);
  expect(decodeURIComponent(link)).toContain("storeCode: K1");
});
