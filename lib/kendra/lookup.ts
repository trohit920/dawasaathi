/**
 * @file Browser Kendra lookup (I/O adapter over the pure rank, pin and shard modules),
 * per .dev/contracts/kendra-lookup.md. Loads only what a lookup needs: the manifest, the
 * PIN shard for the PIN's 2-digit prefix, and the Kendra shards whose box is within
 * MAX_RADIUS_KM of the point. Reports byte progress, caches successes and forgets
 * failures so a retry refetches. Any network or parse failure becomes "load-failed".
 */
import { DawaSaathiError } from "../errors";
import { isValidPin, lookupPin } from "./pin";
import { shardKey } from "./pin-directory";
import { type LookupOutcome, type LookupPoint, type LookupProgress, MAX_RADIUS_KM, nearestRows, outcomeFor, pointFromCoords, pointFromPin, unrankedResult, verifiedResult } from "./rank";
import { type KendraManifest, type PinShard, pinFileOf, type ShardRow, shardsNear } from "./shards";

export { MAX_RADIUS_KM, NEAREST_COUNT } from "./rank";
export type { KendraResult, LocationStatus, LookupOutcome, LookupPoint, LookupPrecision, LookupProgress } from "./rank";

/** The subset of fetch the lookup uses (injectable for tests). */
export type FetchLike = (url: string) => Promise<Response>;

/** Raised inside the adapter for any failed or unparsable load; mapped to "load-failed". */
class LookupLoadError extends DawaSaathiError {
  /** Wrap a load failure description. */
  public constructor(message: string) {
    super("KENDRA_DATA_UNAVAILABLE", message);
  }
}

const NOT_FOUND = 404;
/** A prefix with no PIN shard (no directory entry, no Kendra): every PIN in it is unknown. */
const EMPTY_PIN_SHARD: PinShard = { pins: {}, p4: {}, p3: {}, unranked: {} };
const BASE = "/data";

/** Progress over the files one lookup loads. */
class ProgressTracker {
  private readonly loaded = new Map<string, number>();
  private readonly totals = new Map<string, number | null>();
  /** Track progress for one lookup, notifying the optional listener. */
  public constructor(private readonly listener?: (p: LookupProgress) => void) {}
  /** Record bytes for one file and notify. */
  public update(url: string, loadedBytes: number, totalBytes: number | null): void {
    this.loaded.set(url, loadedBytes);
    this.totals.set(url, totalBytes !== null && loadedBytes > totalBytes ? null : totalBytes);
    const totals = [...this.totals.values()];
    const loaded = [...this.loaded.values()].reduce((a, b) => a + b, 0);
    this.listener?.({ loadedBytes: loaded, totalBytes: totals.includes(null) ? null : totals.reduce<number>((a, b) => a + (b ?? 0), 0) });
  }
}

/** Read a body, reporting progress per chunk when the stream is available. */
async function readText(url: string, response: Response, progress: ProgressTracker): Promise<string> {
  const header = response.headers.get("content-length");
  const total = header === null || !/^\d+$/u.test(header) ? null : Number(header);
  if (response.body === null) {
    const text = await response.text();
    progress.update(url, text.length, total);
    return text;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    loaded += value.byteLength;
    text += decoder.decode(value, { stream: true });
    progress.update(url, loaded, total);
  }
  return text + decoder.decode();
}

/** Loads JSON at a path: 404 yields the fallback when one is given; other failures throw. */
type Loader = <T>(path: string, progress: ProgressTracker, notFound?: T) => Promise<T>;

/** Fetch one path as JSON, raising LookupLoadError on any failure. */
async function fetchJson(fetchFn: FetchLike, path: string, progress: ProgressTracker, notFound: unknown): Promise<unknown> {
  const url = `${BASE}/${path}`;
  let response: Response;
  try {
    response = await fetchFn(url);
  } catch (error) {
    throw new LookupLoadError(`${url}: ${String(error)}`);
  }
  if (response.status === NOT_FOUND && notFound !== undefined) return notFound;
  if (!response.ok) throw new LookupLoadError(`${url} returned ${String(response.status)}`);
  try {
    return JSON.parse(await readText(url, response, progress)) as unknown;
  } catch (error) {
    throw new LookupLoadError(`${url}: ${String(error)}`);
  }
}

/** A caching loader: successes are kept, failures forgotten so a retry refetches. */
function createLoader(fetchFn: FetchLike): Loader {
  const cache = new Map<string, Promise<unknown>>();
  return <T,>(path: string, progress: ProgressTracker, notFound?: T): Promise<T> => {
    const pending = cache.get(path) ?? fetchJson(fetchFn, path, progress, notFound);
    if (!cache.has(path)) {
      cache.set(path, pending);
      pending.catch(() => cache.delete(path));
    }
    return pending as Promise<T>;
  };
}

/** The two lookup functions of the contract. */
export interface KendraLookup {
  readonly lookupByPin: (pin: string, onProgress?: (p: LookupProgress) => void) => Promise<LookupOutcome>;
  readonly lookupByCoords: (lat: number, lng: number, onProgress?: (p: LookupProgress) => void) => Promise<LookupOutcome>;
}

/** A lookup bound to one fetch implementation, with its own cache. */
export function createKendraLookup(fetchFn: FetchLike): KendraLookup {
  const load = createLoader(fetchFn);

  /** Rank verified Kendras near the point and attach the unranked ones of its PIN. */
  async function rank(point: LookupPoint, unranked: PinShard["unranked"], progress: ProgressTracker): Promise<LookupOutcome> {
    const manifest = await load<KendraManifest>("kendras/manifest.json", progress);
    const shards = await Promise.all(shardsNear(manifest, point, MAX_RADIUS_KM).map((key) => load<ShardRow[]>(`kendras/shards/${key}.json`, progress)));
    const ranked = nearestRows(point, shards.flat()).map(({ row }) => verifiedResult(row, point));
    const area = point.pin === null ? [] : (unranked[point.pin] ?? []).map(unrankedResult);
    return outcomeFor(point, ranked, area);
  }

  /** Run a lookup, mapping any load failure to "load-failed". */
  async function guarded(run: () => Promise<LookupOutcome>): Promise<LookupOutcome> {
    try {
      return await run();
    } catch (error) {
      if (error instanceof LookupLoadError) return { kind: "load-failed", retryable: true };
      throw error;
    }
  }

  return {
    lookupByPin: (raw, onProgress) => guarded(async () => {
      const pin = raw.trim();
      if (!isValidPin(pin)) return { kind: "pin-invalid" };
      const progress = new ProgressTracker(onProgress);
      const shard = await load<PinShard>(`pins/${shardKey(pin)}.json`, progress, EMPTY_PIN_SHARD);
      const { pins, areas } = pinFileOf(shard);
      const hit = lookupPin(pins, pin, areas);
      return hit === null ? { kind: "pin-unknown" } : rank(pointFromPin(hit), shard.unranked, progress);
    }),
    lookupByCoords: (lat, lng, onProgress) => guarded(() => rank(pointFromCoords(lat, lng), {}, new ProgressTracker(onProgress))),
  };
}

const browserLookup = createKendraLookup((url) => fetch(url));

/** Look up Kendras near a PIN code. */
export function lookupByPin(pin: string, onProgress?: (p: LookupProgress) => void): Promise<LookupOutcome> {
  return browserLookup.lookupByPin(pin, onProgress);
}

/** Look up Kendras near the device's location. */
export function lookupByCoords(lat: number, lng: number, onProgress?: (p: LookupProgress) => void): Promise<LookupOutcome> {
  return browserLookup.lookupByCoords(lat, lng, onProgress);
}
