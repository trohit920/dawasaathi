/**
 * @file GET /api/health: what the app can do right now (data age, photo reading,
 * reports, build id). Calls no paid service; 503 only when the catalogue is missing.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { HEALTH_HTTP, healthReport } from "@/lib/observe/health";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Parsed build report (snapshot and fetch time), or null when missing or unreadable. */
function catalogueMeta(): unknown {
  try {
    return JSON.parse(readFileSync(join(process.cwd(), "public", "data", "build-report.json"), "utf8")) as unknown;
  } catch {
    return null;
  }
}

/** Report health. */
export function GET(): Response {
  const report = healthReport({ env: process.env, catalogueMeta: catalogueMeta(), now: new Date() });
  return Response.json(report, { status: HEALTH_HTTP[report.status], headers: { "cache-control": "no-store" } });
}
