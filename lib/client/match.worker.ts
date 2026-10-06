/// <reference lib="webworker" />
/**
 * @file Web Worker: loads and validates the catalogue and runs the deterministic
 * matcher off the main thread (keeps the page responsive on low-end phones). It only
 * accepts a confirmed canonical Composition, never a raw extraction.
 */
import { matchComposition } from "../match/match";
import { compositionFromJson, type LoadedCatalogue, loadCatalogue } from "../match/serialise";

/** Requests the worker understands. */
export type WorkerRequest = { readonly id: number; readonly type: "match"; readonly composition: unknown } | { readonly id: number; readonly type: "molecules" };

declare const self: DedicatedWorkerGlobalScope;

let catalogue: Promise<LoadedCatalogue> | null = null;

/** Fetch and validate the catalogue once. */
function getCatalogue(): Promise<LoadedCatalogue> {
  catalogue ??= fetch("/data/catalogue.json").then(async (r) => loadCatalogue((await r.json()) as unknown));
  return catalogue;
}

self.onmessage = (event: MessageEvent<WorkerRequest>): void => {
  const request = event.data;
  getCatalogue()
    .then((c) => {
      if (request.type === "match") {
        self.postMessage({ id: request.id, ok: true, result: matchComposition(compositionFromJson(request.composition), c.index), fetchedAtUtc: c.fetchedAtUtc, snapshot: c.snapshot });
        return;
      }
      const molecules = [...new Set([...c.index.byKey.values()].flat().flatMap((p) => p.composition.components.map((x) => x.molecule)))].sort();
      self.postMessage({ id: request.id, ok: true, molecules });
    })
    .catch(() => { self.postMessage({ id: request.id, ok: false }); });
};
