/**
 * @file POST /api/stock-report: thin adapter over handleStockReport (community "they had
 * it / they did not" report; no free text, no personal data).
 */
import { stockDeps } from "@/lib/stock/deps";
import { handleStockReport } from "@/lib/stock/handle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Accept one report. */
export async function POST(request: Request): Promise<Response> {
  return handleStockReport(request, stockDeps());
}
