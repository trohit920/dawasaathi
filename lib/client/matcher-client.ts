/**
 * @file Main-thread client for the match worker, with an in-thread fallback when
 * workers are unavailable. Results are identical either way (same pure matcher).
 */
import { matchComposition } from "../match/match";
import { isInvalidInput, type Reading, readingToComposition } from "../match/reading";
import type { DataVersion } from "../data/freshness";
import { compositionToJson } from "../match/serialise";
import type { MatchResult } from "../match/types";
import { getCatalogue } from "./catalogue";
import { DataLoadError } from "./errors";

/** Match outcome with the catalogue fetch time and the data version that produced it. */
export interface MatchResponse {
  readonly result: MatchResult;
  readonly fetchedAtUtc: string;
  /** Travels with the result into the slip and report payloads. */
  readonly dataVersion: DataVersion;
}

let worker: Worker | null = null;
let nextId = 0;
const pending = new Map<number, (data: Record<string, unknown>) => void>();

/** The shared worker instance, or null when workers are unsupported. */
function getWorker(): Worker | null {
  if (worker !== null || typeof Worker === "undefined") {
    return worker;
  }
  worker = new Worker(new URL("./match.worker.ts", import.meta.url));
  worker.onmessage = (event: MessageEvent<Record<string, unknown>>): void => {
    const id = event.data.id as number;
    pending.get(id)?.(event.data);
    pending.delete(id);
  };
  return worker;
}

/** Send one request to the worker. */
function ask(message: Record<string, unknown>): Promise<Record<string, unknown>> | null {
  const w = getWorker();
  if (w === null) {
    return null;
  }
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, (data) => { if (data.ok === true) resolve(data); else reject(new DataLoadError("WORKER_FAILED", "match worker failed")); });
    w.postMessage({ ...message, id });
  });
}

/** Match a confirmed reading: it becomes the canonical Composition here, and only that is matched. */
export async function matchInBackground(reading: Reading): Promise<MatchResponse> {
  const composition = readingToComposition(reading);
  if (isInvalidInput(composition)) {
    const c = await getCatalogue();
    return { result: composition, fetchedAtUtc: c.fetchedAtUtc, dataVersion: { snapshotId: c.snapshot, fetchedAtUtc: c.fetchedAtUtc } };
  }
  const reply = ask({ type: "match", composition: compositionToJson(composition) });
  if (reply === null) {
    const c = await getCatalogue();
    return { result: matchComposition(composition, c.index), fetchedAtUtc: c.fetchedAtUtc, dataVersion: { snapshotId: c.snapshot, fetchedAtUtc: c.fetchedAtUtc } };
  }
  const data = await reply;
  const fetchedAtUtc = data.fetchedAtUtc as string;
  return { result: data.result as MatchResult, fetchedAtUtc, dataVersion: { snapshotId: data.snapshot as string, fetchedAtUtc } };
}

/** Catalogue molecule names for suggestions. */
export async function moleculeSuggestions(): Promise<readonly string[]> {
  const reply = ask({ type: "molecules" });
  if (reply === null) {
    const c = await getCatalogue();
    return [...new Set([...c.index.byKey.values()].flat().flatMap((p) => p.composition.components.map((x) => x.molecule)))].sort();
  }
  return (await reply).molecules as string[];
}
