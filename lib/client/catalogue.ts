/**
 * @file Browser loader for the catalogue and Kendra data (I/O), cached per page load.
 * The service worker serves these stale-while-revalidate, so they work offline.
 */
import type { IndexRow, KendraDetail, KendraIndexFile, PinFile } from "../kendra/data";
import { type LoadedCatalogue, loadCatalogue } from "../match/serialise";
import { DataLoadError } from "./errors";

let cataloguePromise: Promise<LoadedCatalogue> | null = null;
const stateCache = new Map<number, Promise<readonly KendraDetail[]>>();
let indexPromise: Promise<KendraIndexFile> | null = null;
let pinsPromise: Promise<PinFile> | null = null;
let unverifiedPromise: Promise<Readonly<Record<string, readonly KendraDetail[]>>> | null = null;

/** Fetch JSON or throw DataLoadError. */
async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new DataLoadError("DATA_UNAVAILABLE", `${url} returned ${String(response.status)}`);
  }
  return (await response.json()) as unknown;
}

/** The parsed catalogue (validated). */
export function getCatalogue(): Promise<LoadedCatalogue> {
  cataloguePromise ??= fetchJson("/data/catalogue.json").then(loadCatalogue);
  return cataloguePromise;
}

/** The compact Kendra index. */
export function getKendraIndex(): Promise<KendraIndexFile> {
  indexPromise ??= fetchJson("/data/kendras/index.json").then((v) => v as KendraIndexFile);
  return indexPromise;
}

/** PIN centroids. */
export function getPins(): Promise<PinFile> {
  pinsPromise ??= fetchJson("/data/kendras/pins.json").then((v) => v as PinFile);
  return pinsPromise;
}

/** Kendras with unverified map positions, by PIN code. */
export function getUnverified(): Promise<Readonly<Record<string, readonly KendraDetail[]>>> {
  unverifiedPromise ??= fetchJson("/data/kendras/unverified.json").then((v) => v as Record<string, KendraDetail[]>).catch(() => ({}));
  return unverifiedPromise;
}

/** Display details for one state. */
export function getStateDetails(stateId: number): Promise<readonly KendraDetail[]> {
  const cached = stateCache.get(stateId) ?? fetchJson(`/data/kendras/states/${String(stateId)}.json`).then((v) => v as KendraDetail[]);
  stateCache.set(stateId, cached);
  return cached;
}

/** Details for index rows (loads only the states needed). */
export async function detailsFor(rows: readonly IndexRow[]): Promise<(KendraDetail | null)[]> {
  return Promise.all(rows.map(async ([, , stateId, local]) => (await getStateDetails(stateId))[local] ?? null));
}
