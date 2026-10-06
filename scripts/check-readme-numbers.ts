/**
 * @file Checks README numbers against evals/results.json and an allowlist computed from
 * code (locale count, demo count, MCP tool count, upload limit). `--write` regenerates
 * the table block. Exits 1 with each problem listed when the README is out of date.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DEMO_GALLERY } from "../lib/demo/gallery";
import { checkReadme, renderTable, type ResultMetric, withTable } from "../lib/docs/readme-numbers";
import { MAX_IMAGE_BYTES } from "../lib/guard/image-check";
import { LOCALES } from "../lib/i18n/config";
import { createLogger } from "../lib/observe/logger";

const README = "README.md";
const RESULTS = "evals/results.json";
const TOOLS_DIR = "mcp/src/tools";
const BYTES_PER_MIB = 1_048_576;
const logger = createLogger({ component: "check-readme-numbers" });

/** Count of MCP tools registered in the tools directory. */
function mcpToolCount(): number {
  return readdirSync(TOOLS_DIR).filter((f) => f.endsWith(".ts")).map((f) => readFileSync(join(TOOLS_DIR, f), "utf8")).filter((src) => src.includes("server.registerTool(")).length;
}

/** Numbers README prose may use, each derived from code. */
function allowlist(): Set<string> {
  return new Set([LOCALES.length, DEMO_GALLERY.length, mcpToolCount(), MAX_IMAGE_BYTES / BYTES_PER_MIB].map(String));
}

const metrics = (JSON.parse(readFileSync(RESULTS, "utf8")) as { metrics: Record<string, ResultMetric> }).metrics;
const readme = readFileSync(README, "utf8");
if (process.argv.includes("--write")) {
  writeFileSync(README, withTable(readme, renderTable(metrics)));
  logger.info({ metrics: Object.keys(metrics).length }, "README numbers table regenerated");
} else {
  const problems = checkReadme(readme, metrics, allowlist());
  if (problems.length > 0) {
    logger.error({ problems }, "README numbers do not match");
    process.exitCode = 1;
  } else {
    logger.info({ allowed: [...allowlist()] }, "README numbers match results.json and code");
  }
}
