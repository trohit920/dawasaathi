/**
 * @file Build-output check: the /api/scan function trace must include the catalogue, so
 * strength hints work on Vercel (serverless bundles contain only traced files). Run after
 * `next build`; exits 1 when the file is missing from the trace.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createLogger } from "../lib/observe/logger";

const DIST_DIR = process.env.NEXT_DIST_DIR ?? ".next";
const TRACE = `${DIST_DIR}/server/app/api/scan/route.js.nft.json`;
const REQUIRED = resolve("public/data/catalogue.json");
const logger = createLogger({ component: "check-build-trace" });

const trace = JSON.parse(readFileSync(TRACE, "utf8")) as { files: string[] };
const files = trace.files.map((f) => resolve(join(DIST_DIR, "server/app/api/scan", f)));
if (files.includes(REQUIRED)) {
  logger.info({ trace: TRACE, files: files.length }, "scan function trace includes the catalogue");
} else {
  logger.error({ trace: TRACE, missing: REQUIRED }, "scan function trace is missing the catalogue: strength hints would be off on Vercel");
  process.exitCode = 1;
}
