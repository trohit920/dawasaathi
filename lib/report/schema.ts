/**
 * @file Report-a-wrong-result payload (pure), per .dev/contracts/report-grievance.md.
 * The schema is strict (unknown fields are rejected), so nothing beyond the contract can
 * be stored: no image, no composition text, only drug codes. The optional note is capped
 * at 500 characters and scrubbed of e-mail addresses and phone-like digit runs (any
 * script's digits) before it is stored.
 */
import "../match/zod-config";
import { z } from "zod";
import { LOCALES } from "../i18n/config";

/** Longest note accepted, in characters, before scrubbing. */
export const MAX_NOTE_CHARS = 500;
/** Most drug codes in one report. */
export const MAX_DRUG_CODES = 10;
/** Replacement for scrubbed contact details. */
export const SCRUBBED = "[removed]";
/** Digit runs at least this long (ignoring spaces, dots, dashes, brackets, a leading +) count as phone or ID numbers. */
export const MIN_PHONE_DIGITS = 10;
const MAX_DRUG_CODE = 999_999_999;

/** Letters with their combining marks (Indic vowel signs), digits and e-mail punctuation. */
const EMAIL = /[\p{L}\p{M}\p{N}._%+-]+@[\p{L}\p{M}\p{N}-]+(?:\.[\p{L}\p{M}\p{N}-]+)+/gu;
/** Spelled-out addresses: "ravi at gmail dot com", "ravi (at) gmail (dot) com", "ravi [at] gmail [dot] in". */
const SPELLED_EMAIL = /[\p{L}\p{M}\p{N}._%+-]+\s*(?:\s+at\s+|\(at\)|\[at\])\s*[\p{L}\p{M}\p{N}-]+(?:\s*(?:\s+dot\s+|\(dot\)|\[dot\])\s*[\p{L}\p{M}\p{N}-]+)+/giu;
/** Control and format characters (newlines, ANSI escapes, bidi overrides), except ZWNJ and ZWJ which Indic text needs. */
const CONTROL = /(?![\u200C\u200D])[\p{Cc}\p{Cf}]+/gu;
const DIGIT_RUN = /\+?\p{Nd}[\p{Nd}\s().-]*\p{Nd}/gu;
const DIGIT = /\p{Nd}/gu;

/** The stored report body. */
export const reportSchema = z.strictObject({
  resultKind: z.enum(["MATCH", "NO_SAFE_MATCH", "CANNOT_VERIFY", "NOT_IN_CATALOGUE", "KENDRA"]),
  drugCodes: z.array(z.int().min(1).max(MAX_DRUG_CODE)).max(MAX_DRUG_CODES),
  storeCode: z.string().regex(/^[A-Za-z0-9-]{1,32}$/u).optional(),
  reason: z.enum(["wrong-medicine", "wrong-price", "kendra-closed-or-moved", "wrong-location", "translation", "other"]),
  note: z.string().max(MAX_NOTE_CHARS).optional(),
  dataVersion: z.string().regex(/^(?:\d{8}T\d{6}Z|unknown)$/u),
  locale: z.enum(LOCALES),
  source: z.enum(["photo", "typed", "demo"]),
});

/** A validated report. */
export type ReportBody = z.infer<typeof reportSchema>;

/** Replace control and format characters (except ZWNJ/ZWJ) by a space and collapse spaces. */
export function stripControls(text: string): string {
  return text.replace(CONTROL, " ").replace(/ {2,}/gu, " ");
}

/** Remove control characters, e-mail addresses (also spelled out) and phone-like digit runs (any script's digits) from free text. */
export function scrubNote(note: string): string {
  return stripControls(note)
    .replace(EMAIL, SCRUBBED)
    .replace(SPELLED_EMAIL, SCRUBBED)
    .replace(DIGIT_RUN, (run) => ((run.match(DIGIT) ?? []).length >= MIN_PHONE_DIGITS ? SCRUBBED : run))
    .trim();
}

/** Validate a parsed JSON body; the note comes back scrubbed (and is dropped when empty). */
export function parseReport(value: unknown): ReportBody | null {
  const result = reportSchema.safeParse(value);
  if (!result.success) return null;
  const { note, ...rest } = result.data;
  const cleaned = note === undefined ? "" : scrubNote(note);
  return cleaned === "" ? rest : { ...rest, note: cleaned };
}
