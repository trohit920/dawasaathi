/**
 * @file GET /api/stock?store=A,B&drug=1,2: stock summaries (official first, then
 * community counts). Labels only; Kendra order never depends on them.
 */
import { stockDeps } from "@/lib/stock/deps";
import { handleStockQuery } from "@/lib/stock/handle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Return summaries. */
export async function GET(request: Request): Promise<Response> {
  return handleStockQuery(request, stockDeps());
}
