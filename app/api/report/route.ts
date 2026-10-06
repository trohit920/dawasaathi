/**
 * @file POST /api/report: thin Next.js adapter over handleReport (structured report of
 * a wrong result; no images, no free text beyond a scrubbed 500-character note).
 */
import { reportDeps } from "@/lib/report/deps";
import { handleReport } from "@/lib/report/handle-report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Accept one report. */
export async function POST(request: Request): Promise<Response> {
  return handleReport(request, reportDeps());
}
