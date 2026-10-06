/**
 * @file Reads the only allowed fact sources (results.json, build report, catalogue and
 * Kendra index headers, the PIN directory meta, STATE.md build log, cited-source table) and writes
 * src/generated/facts.json. Any missing source or field fails the media build.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createLogger } from "../../lib/observe/logger";
import { buildFactTable, type CitedEntry, type FactInputs } from "../src/lib/fact-build";

const JSON_INDENT = 2;

const ROOT = join(import.meta.dirname, "..", "..");
const OUT = join(import.meta.dirname, "..", "src", "generated", "facts.json");
const logger = createLogger({ component: "collect-facts" });

/** Parse a JSON file relative to the repository root. */
function json(path: string): unknown {
  return JSON.parse(readFileSync(join(ROOT, path), "utf8")) as unknown;
}

const results = json("evals/results.json") as { metrics: FactInputs["results"] };
const catalogue = json("public/data/catalogue.json") as { fetched_at_utc: string; products: unknown[] };
const kendras = json("public/data/kendras/index.json") as FactInputs["kendraMeta"];
const cited = json("media/src/lib/cited-sources.json") as { entries: Record<string, CitedEntry> };
const facts = buildFactTable({
  results: results.metrics,
  buildReport: json("public/data/build-report.json") as FactInputs["buildReport"],
  catalogueMeta: { fetched_at_utc: catalogue.fetched_at_utc, products: catalogue.products.length },
  kendraMeta: { fetched_at_utc: kendras.fetched_at_utc, count: kendras.count, unverified_count: kendras.unverified_count },
  pinMeta: json("public/data/pins/meta.json") as FactInputs["pinMeta"],
  stateMarkdown: readFileSync(join(ROOT, ".dev/STATE.md"), "utf8"),
  cited: cited.entries,
});
writeFileSync(OUT, `${JSON.stringify(facts, null, JSON_INDENT)}\n`);
logger.info({ facts: Object.keys(facts).length, out: OUT }, "facts collected");
