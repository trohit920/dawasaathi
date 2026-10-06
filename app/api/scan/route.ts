/**
 * @file POST /api/scan: thin Next.js adapter over handleScan. Node runtime (crypto,
 * Buffer), 30 s limit; never cached.
 */
import { handleScan } from "@/lib/scan/handle-scan";
import { scanDeps } from "@/lib/scan/deps";

export const runtime = "nodejs";
export const maxDuration = 30;
export const dynamic = "force-dynamic";

/** Handle a scan upload. */
export async function POST(request: Request): Promise<Response> {
  return handleScan(request, scanDeps());
}
