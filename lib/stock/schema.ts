/**
 * @file POST /api/stock-report body and GET /api/stock query (pure, strict). Nothing else
 * is accepted: no free text, no name, no phone, no location.
 */
import "../match/zod-config";
import { z } from "zod";
import { LOCALES } from "../i18n/config";

/** Most stores and drugs per GET /api/stock. */
export const MAX_QUERY_STORES = 10;
export const MAX_QUERY_DRUGS = 5;
const STORE_CODE = /^[A-Za-z0-9-]{1,32}$/u;
const MAX_DRUG_CODE = 999_999_999;

/** The report body. */
export const stockReportSchema = z.strictObject({
  storeCode: z.string().regex(STORE_CODE),
  drugCode: z.int().min(1).max(MAX_DRUG_CODE),
  found: z.boolean(),
  dataVersion: z.string().regex(/^(?:\d{8}T\d{6}Z|unknown)$/u),
  locale: z.enum(LOCALES),
});

/** A validated report. */
export type StockReportBody = z.infer<typeof stockReportSchema>;

/** Parse `store=A,B&drug=1,2`; null when malformed or over the limits. */
export function parseStockQuery(params: URLSearchParams): { storeCodes: string[]; drugCodes: number[] } | null {
  const storeCodes = (params.get("store") ?? "").split(",").filter((s) => s !== "");
  const drugText = (params.get("drug") ?? "").split(",").filter((s) => s !== "");
  if (storeCodes.length === 0 || drugText.length === 0 || storeCodes.length > MAX_QUERY_STORES || drugText.length > MAX_QUERY_DRUGS) return null;
  if (!storeCodes.every((s) => STORE_CODE.test(s)) || !drugText.every((d) => /^[1-9]\d{0,8}$/u.test(d))) return null;
  return { storeCodes: [...new Set(storeCodes)], drugCodes: [...new Set(drugText.map(Number))] };
}
