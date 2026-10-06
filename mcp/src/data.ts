/**
 * @file Loads the locally built Jan Aushadhi data from JANAUSHADHI_DATA_DIR (I/O).
 * The package ships no data: the user builds it locally (npm run data:build in the
 * app) and points this server at the output directory.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DawaSaathiError } from "../../lib/errors";
import type { KendraDetail, KendraIndexFile, PinFile, UnrankedDetail } from "../../lib/kendra/data";
import { type LoadedCatalogue, loadCatalogue } from "../../lib/match/serialise";

/** Data could not be loaded. */
export class McpDataError extends DawaSaathiError {}

/** Everything the tools need, already parsed. */
export interface ServerData {
  readonly catalogue: LoadedCatalogue;
  readonly kendras: KendraIndexFile;
  readonly pins: PinFile;
  readonly states: ReadonlyMap<number, readonly KendraDetail[]>;
  readonly unverified: Readonly<Record<string, readonly UnrankedDetail[]>>;
}

/** Read and parse a JSON file or throw McpDataError. */
function readJson(path: string): unknown {
  if (!existsSync(path)) {
    throw new McpDataError("DATA_FILE_MISSING", `missing ${path}`);
  }
  return JSON.parse(readFileSync(path, "utf8")) as unknown;
}

/** Load the data directory (the app's public/data layout). */
export function loadData(dir: string | undefined): ServerData {
  if (dir === undefined || dir.trim() === "") {
    throw new McpDataError("DATA_DIR_UNSET", "JANAUSHADHI_DATA_DIR is not set. Build the data locally (npm run data:build in the DawaSaathi app) and set JANAUSHADHI_DATA_DIR to its public/data directory.");
  }
  if (!existsSync(join(dir, "catalogue.json"))) {
    throw new McpDataError("DATA_DIR_INVALID", `No catalogue.json in ${dir}. Run npm run data:build in the DawaSaathi app first.`);
  }
  const stateDir = join(dir, "kendras", "states");
  const states = new Map<number, KendraDetail[]>();
  for (const name of existsSync(stateDir) ? readdirSync(stateDir) : []) {
    states.set(Number(name.replace(".json", "")), readJson(join(stateDir, name)) as KendraDetail[]);
  }
  return {
    catalogue: loadCatalogue(readJson(join(dir, "catalogue.json"))),
    kendras: readJson(join(dir, "kendras", "index.json")) as KendraIndexFile,
    pins: readJson(join(dir, "kendras", "pins.json")) as PinFile,
    states,
    unverified: existsSync(join(dir, "kendras", "unverified.json")) ? (readJson(join(dir, "kendras", "unverified.json")) as Record<string, UnrankedDetail[]>) : {},
  };
}
