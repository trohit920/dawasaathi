/**
 * @file Report a problem (B4), pure parts: the request body of
 * .dev/contracts/report-grievance.md, reading the context from the page query, the
 * mailto fallback, and the screen state for each server reply. No images, no
 * composition text beyond drug codes, never personal data.
 */

/** What the report is about. */
export type ReportKind = "MATCH" | "NO_SAFE_MATCH" | "CANNOT_VERIFY" | "NOT_IN_CATALOGUE" | "KENDRA";
/** Why the user is reporting. */
export type ReportReason = "wrong-medicine" | "wrong-price" | "kendra-closed-or-moved" | "wrong-location" | "translation" | "other";
/** Where the reading came from. */
export type ReportSource = "photo" | "typed" | "demo";

/** POST /api/report body (contract). */
export interface ReportBody {
  readonly resultKind: ReportKind;
  readonly drugCodes: number[];
  readonly storeCode?: string;
  readonly reason: ReportReason;
  readonly note?: string;
  readonly dataVersion: string;
  readonly locale: string;
  readonly source: ReportSource;
}

/** Context taken from the page address. */
export interface ReportContext {
  readonly kind: ReportKind;
  readonly drugCodes: number[];
  readonly storeCode: string | null;
}

/** Longest note accepted (characters). */
export const MAX_NOTE = 500;
/** Reasons offered, in order, per report kind. */
export const REASONS: Readonly<Record<"result" | "kendra", readonly ReportReason[]>> = {
  result: ["wrong-medicine", "wrong-price", "translation", "other"],
  kendra: ["kendra-closed-or-moved", "wrong-location", "translation", "other"],
};
const KINDS: ReadonlySet<string> = new Set(["MATCH", "NO_SAFE_MATCH", "CANNOT_VERIFY", "NOT_IN_CATALOGUE", "KENDRA"]);
const STORE_CODE = /^[A-Za-z0-9-]{1,32}$/u;
const MAX_CODES = 10;
/** HTTP statuses of the report endpoint. */
const STATUS = { accepted: 202, invalid: 400, notFound: 404, rateLimited: 429, unavailable: 503 } as const;

/** Read the report context from query values (unknown values fall back safely). */
export function reportContext(query: { readonly kind?: string; readonly codes?: string; readonly store?: string }): ReportContext {
  const kind = query.kind !== undefined && KINDS.has(query.kind) ? (query.kind as ReportKind) : "MATCH";
  const drugCodes = (query.codes ?? "").split(",").filter((c) => /^\d{1,9}$/u.test(c)).slice(0, MAX_CODES).map(Number);
  const storeCode = query.store !== undefined && STORE_CODE.test(query.store) ? query.store : null;
  return { kind, drugCodes, storeCode: kind === "KENDRA" ? storeCode : null };
}

/** The request body; the note is trimmed, capped and left out when empty. */
export function reportBody(ctx: ReportContext, reason: ReportReason, note: string, meta: { readonly dataVersion: string; readonly locale: string; readonly source: ReportSource }): ReportBody {
  const trimmed = note.trim().slice(0, MAX_NOTE);
  return { resultKind: ctx.kind, drugCodes: ctx.drugCodes, ...(ctx.storeCode === null ? {} : { storeCode: ctx.storeCode }), reason, ...(trimmed === "" ? {} : { note: trimmed }), ...meta };
}

/** What the form shows after a reply. */
export type ReportState = "sent" | "invalid" | "rate-limited" | "fallback";

/** Screen state for an HTTP status (anything unexpected falls back to e-mail). */
export function stateForStatus(status: number): ReportState {
  if (status === STATUS.accepted) return "sent";
  if (status === STATUS.invalid) return "invalid";
  if (status === STATUS.rateLimited) return "rate-limited";
  return "fallback";
}

/** mailto link carrying the same fields as the request (no personal data), or null without a contact address. */
export function mailtoFallback(contact: string | null, subject: string, body: ReportBody): string | null {
  if (contact?.includes("@") !== true) return null;
  const lines = [`resultKind: ${body.resultKind}`, `drugCodes: ${body.drugCodes.join(",")}`, ...(body.storeCode === undefined ? [] : [`storeCode: ${body.storeCode}`]), `reason: ${body.reason}`, `dataVersion: ${body.dataVersion}`, `locale: ${body.locale}`, `source: ${body.source}`, ...(body.note === undefined ? [] : ["", body.note])];
  return `mailto:${encodeURIComponent(contact)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
}
