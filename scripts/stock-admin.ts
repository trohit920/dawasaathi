/**
 * @file `npm run stock:list [-- --store X] [--drug N] [--since 7d]` and
 * `npm run stock:clear -- --store X [--drug N]` (moderation). Reads Upstash when the
 * UPSTASH_REDIS_REST_* variables are set; otherwise there is nothing to read (the dev
 * memory store lives inside the dev server).
 */
import { parseArgs } from "node:util";
import { Redis } from "@upstash/redis";
import { createLogger } from "../lib/observe/logger";
import { parseSince } from "../lib/report/review";
import { formatStockTable, stockRowsSince } from "../lib/stock/review";
import { UpstashStockStore } from "../lib/stock/store";

const logger = createLogger({ component: "stock-admin" });
const EXIT_USAGE = 2;
/** argv index of the command (after node and the script path). */
const COMMAND_ARG = 2;

/** Run the command. */
async function main(): Promise<void> {
  const command = process.argv[COMMAND_ARG];
  const { values } = parseArgs({ args: process.argv.slice(COMMAND_ARG + 1), options: { store: { type: "string" }, drug: { type: "string" }, since: { type: "string" } } });
  const url = process.env.UPSTASH_REDIS_REST_URL ?? "";
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? "";
  const drugCode = values.drug === undefined ? undefined : Number(values.drug);
  const sinceMs = values.since === undefined ? null : parseSince(values.since, Date.now());
  const bad = url === "" || token === "" || !["list", "clear"].includes(command ?? "") || (command === "clear" && values.store === undefined) || (drugCode !== undefined && !Number.isInteger(drugCode)) || (values.since !== undefined && sinceMs === null);
  if (bad) {
    logger.error({}, "usage (with UPSTASH_REDIS_REST_URL and _TOKEN set): stock:list [-- --store X] [--drug N] [--since 7d]; stock:clear -- --store X [--drug N]");
    process.exitCode = EXIT_USAGE;
    return;
  }
  const store = new UpstashStockStore(new Redis({ url, token, enableTelemetry: false }));
  if (command === "clear") {
    logger.info({ removedPairs: await store.clear(values.store ?? "", drugCode) }, "stock reports cleared");
    return;
  }
  const pairs = await store.listAll({ ...(values.store === undefined ? {} : { storeCode: values.store }), ...(drugCode === undefined ? {} : { drugCode }) }, Date.now());
  process.stdout.write(formatStockTable(stockRowsSince(pairs, sinceMs)));
}

void main();
