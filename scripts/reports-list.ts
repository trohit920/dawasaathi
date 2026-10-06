/**
 * @file `npm run reports:list [-- --since 7d|YYYY-MM-DD] [--json]`: print stored wrong-result
 * reports for the weekly review (I/O adapter). Reads Upstash `reports:v1` when the
 * UPSTASH_REDIS_REST_* variables are set, else the development file .local/reports.jsonl.
 */
import { parseArgs } from "node:util";
import { reportStoreFromEnv } from "../lib/report/deps";
import { formatReportJson, formatReportTable, parseSince, reportsSince } from "../lib/report/review";
import { createLogger } from "../lib/observe/logger";

const EXIT_USAGE = 2;
const logger = createLogger({ component: "reports-list" });

/** Run the CLI. */
async function main(): Promise<void> {
  const { values } = parseArgs({ options: { since: { type: "string" }, json: { type: "boolean", default: false } } });
  const sinceMs = values.since === undefined ? null : parseSince(values.since, Date.now());
  if (values.since !== undefined && sinceMs === null) {
    logger.error({ since: values.since }, "--since takes 7d (days back) or YYYY-MM-DD");
    process.exitCode = EXIT_USAGE;
    return;
  }
  const store = reportStoreFromEnv({ ...process.env, NODE_ENV: process.env.NODE_ENV === "production" ? "production" : "development" });
  if (store === null) {
    logger.error({}, "no report store: set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN");
    process.exitCode = 1;
    return;
  }
  const reports = reportsSince(await store.list(), sinceMs);
  process.stdout.write(values.json ? formatReportJson(reports) : formatReportTable(reports));
}

void main();
