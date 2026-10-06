/**
 * @file `npm run check:deploy [-- --env-file .vercel/.env.production.local]`: refuse a
 * production deploy while a readiness error stands (I/O adapter over
 * lib/config/readiness.ts). The env file is the one `vercel pull` writes; values from it
 * override the process environment. Exit 1 on any error; warnings are printed only.
 */
import { existsSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { DATA_PERMISSION_STATUS } from "../lib/config/permission";
import { deployReadiness, parseEnvFile } from "../lib/config/readiness";
import { createLogger } from "../lib/observe/logger";

const REPORT = "public/data/build-report.json";
const logger = createLogger({ component: "check-deploy" });

/** fetched_at_utc of the catalogue build report, or null. */
function catalogueFetchedAt(): string | null {
  try {
    const value = (JSON.parse(readFileSync(REPORT, "utf8")) as { fetched_at_utc?: unknown }).fetched_at_utc;
    return typeof value === "string" ? value : null;
  } catch {
    return null;
  }
}

/** Run the check. */
function main(): void {
  const { values } = parseArgs({ options: { "env-file": { type: "string" } } });
  const file = values["env-file"];
  const fromFile = file !== undefined && existsSync(file) ? parseEnvFile(readFileSync(file, "utf8")) : {};
  const result = deployReadiness({ env: { ...process.env, ...fromFile }, permissionStatus: DATA_PERMISSION_STATUS, catalogueFetchedAtUtc: catalogueFetchedAt(), now: new Date() });
  for (const w of result.warnings) logger.warn({ code: w.code }, w.message);
  for (const e of result.errors) logger.error({ code: e.code }, e.message);
  logger.info({ errors: result.errors.length, warnings: result.warnings.length }, result.errors.length === 0 ? "deploy readiness: ready" : "deploy readiness: NOT ready");
  if (result.errors.length > 0) process.exitCode = 1;
}

main();
