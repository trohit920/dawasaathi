/**
 * @file Matcher CLI (I/O adapter): JSONL on stdin, JSONL on stdout.
 * Each input line is a JSON object with "id" (string) and "extraction" (StripExtraction);
 * each output line has "id", "status" and, depending on status, "reason", "reasons" or
 * "drugCodes". Used by the Python evals. `--confirm-path` runs the app's confirm-screen
 * path (extraction to Reading to Composition) instead of the raw extraction path.
 * Usage: tsx scripts/matcher-cli.ts [--confirm-path] [catalogue.json]
 */
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { z } from "zod";
import { createLogger } from "../lib/observe/logger";
import { stripExtractionSchema } from "../lib/match/extraction-schema";
import { matchComposition, matchExtraction } from "../lib/match/match";
import { isInvalidInput, readingFromExtraction, readingToComposition } from "../lib/match/reading";
import type { StripExtraction } from "../lib/match/extraction-types";
import type { CatalogueIndex } from "../lib/match/catalogue-index";
import type { MatchResult } from "../lib/match/types";
import { resultToLine } from "../lib/match/cli-format";
import { loadCatalogue } from "../lib/match/serialise";

const DEFAULT_CATALOGUE = "public/data/catalogue.json";
const inputLine = z.strictObject({ id: z.string(), extraction: stripExtractionSchema });
const logger = createLogger({ component: "match-cli", destination: process.stderr });

const BAD_JSON = Symbol("bad-json");

/** Parse one JSONL line; returns BAD_JSON instead of throwing on malformed input. */
function parseJsonLine(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return BAD_JSON;
  }
}

/** The app's S4 path: extraction to confirmed Reading to canonical Composition to matcher. */
function viaReading(extraction: StripExtraction, index: CatalogueIndex): MatchResult {
  const composition = readingToComposition(readingFromExtraction(extraction).reading);
  return isInvalidInput(composition) ? composition : matchComposition(composition, index);
}

/** Load the catalogue, then answer one JSONL line at a time. */
async function main(): Promise<void> {
  const confirmPath = process.argv.includes("--confirm-path");
  const [, , ...args] = process.argv;
  const [pathArg] = args.filter((a) => !a.startsWith("--"));
  const path = pathArg ?? DEFAULT_CATALOGUE;
  const catalogue = loadCatalogue(JSON.parse(readFileSync(path, "utf8")) as unknown);
  logger.info({ path, parsed: catalogue.index.parsedCount }, "catalogue loaded");
  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const raw of lines) {
    if (raw.trim() === "") {
      continue;
    }
    const json = parseJsonLine(raw);
    const parsed = inputLine.safeParse(json);
    const line = json === BAD_JSON
      ? { id: null, status: "BAD_LINE", error: "line is not valid JSON" }
      : parsed.success
      ? resultToLine(parsed.data.id, confirmPath ? viaReading(parsed.data.extraction, catalogue.index) : matchExtraction(parsed.data.extraction, catalogue.index))
      : { id: null, status: "BAD_LINE", error: parsed.error.issues[0]?.message ?? "invalid" };
    process.stdout.write(`${JSON.stringify(line)}\n`);
  }
}

await main();
