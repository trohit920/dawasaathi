/**
 * @file Community stock report storage (I/O adapters behind one port). Each report is
 * only a found flag and a time; the reporter appears only as a salted daily key in a dedup marker
 * that expires after 2 days. No IP, install id, name, phone or location is stored.
 * Reports expire after STOCK_REPORT_TTL_DAYS. Memory for dev and tests; Upstash sorted
 * sets per (storeCode, drugCode) in production.
 */
import type { Redis } from "@upstash/redis";
import { DawaSaathiError } from "../errors";

/** Reports older than this are dropped (days). */
export const STOCK_REPORT_TTL_DAYS = 30;
/** Window for the counts shown to users (days). */
export const STOCK_RECENT_DAYS = 7;
export const MS_PER_DAY = 86_400_000;
const DEDUP_TTL_SECONDS = 172_800;
const SECONDS_PER_DAY = 86_400;
const TTL_SECONDS = STOCK_REPORT_TTL_DAYS * SECONDS_PER_DAY;
/** Random characters that make a sorted-set member unique. */
const MEMBER_SUFFIX_CHARS = 8;

/** One stored report. */
export interface StockEntry {
  readonly found: boolean;
  readonly atMs: number;
}

/** Stored reports for one (store, drug) pair. */
export interface StockKeyEntries {
  readonly storeCode: string;
  readonly drugCode: number;
  readonly entries: readonly StockEntry[];
}

/** Storage port. */
export interface StockReportStore {
  /** Add a report unless this reporter already reported the pair today ("duplicate"). */
  add(storeCode: string, drugCode: number, reporterDayKey: string, entry: StockEntry): Promise<"added" | "duplicate">;
  /** Reports of a pair within the TTL, oldest first. */
  entries(storeCode: string, drugCode: number, nowMs: number): Promise<readonly StockEntry[]>;
  /** All pairs, optionally filtered (moderation). */
  listAll(filter: { readonly storeCode?: string; readonly drugCode?: number }, nowMs: number): Promise<readonly StockKeyEntries[]>;
  /** Remove reports of a store (and drug); returns the pairs removed. */
  clear(storeCode: string, drugCode?: number): Promise<number>;
}

/** The store could not be reached (maps to 503). */
export class StockStoreError extends DawaSaathiError {}

/** Pair key. */
export function stockKey(storeCode: string, drugCode: number): string {
  return `stock:${storeCode}:${String(drugCode)}`;
}

/** Entries still inside the TTL (pure). */
export function liveEntries(entries: readonly StockEntry[], nowMs: number): StockEntry[] {
  return entries.filter((e) => nowMs - e.atMs < STOCK_REPORT_TTL_DAYS * MS_PER_DAY).sort((a, b) => a.atMs - b.atMs);
}

/** In-memory store (single process). */
export class MemoryStockStore implements StockReportStore {
  private readonly pairs = new Map<string, { storeCode: string; drugCode: number; entries: StockEntry[] }>();
  private readonly dedup = new Set<string>();

  /** Add one report. */
  public add(storeCode: string, drugCode: number, reporterDayKey: string, entry: StockEntry): Promise<"added" | "duplicate"> {
    const marker = `${reporterDayKey}|${stockKey(storeCode, drugCode)}`;
    if (this.dedup.has(marker)) return Promise.resolve("duplicate");
    this.dedup.add(marker);
    const key = stockKey(storeCode, drugCode);
    const pair = this.pairs.get(key) ?? { storeCode, drugCode, entries: [] };
    pair.entries.push(entry);
    this.pairs.set(key, pair);
    return Promise.resolve("added");
  }

  /** Live entries of a pair. */
  public entries(storeCode: string, drugCode: number, nowMs: number): Promise<readonly StockEntry[]> {
    return Promise.resolve(liveEntries(this.pairs.get(stockKey(storeCode, drugCode))?.entries ?? [], nowMs));
  }

  /** All live pairs matching the filter. */
  public listAll(filter: { readonly storeCode?: string; readonly drugCode?: number }, nowMs: number): Promise<readonly StockKeyEntries[]> {
    return Promise.resolve([...this.pairs.values()]
      .filter((p) => (filter.storeCode === undefined || p.storeCode === filter.storeCode) && (filter.drugCode === undefined || p.drugCode === filter.drugCode))
      .map((p) => ({ storeCode: p.storeCode, drugCode: p.drugCode, entries: liveEntries(p.entries, nowMs) }))
      .filter((p) => p.entries.length > 0));
  }

  /** Remove matching pairs. */
  public clear(storeCode: string, drugCode?: number): Promise<number> {
    const keys = [...this.pairs.entries()].filter(([, p]) => p.storeCode === storeCode && (drugCode === undefined || p.drugCode === drugCode)).map(([k]) => k);
    for (const k of keys) this.pairs.delete(k);
    return Promise.resolve(keys.length);
  }
}

/** Sorted-set member for an entry: found flag, time and a random suffix (unique, no identity). */
function member(entry: StockEntry): string {
  return `${entry.found ? "1" : "0"}:${String(entry.atMs)}:${crypto.randomUUID().slice(0, MEMBER_SUFFIX_CHARS)}`;
}

/** Parse a member back into an entry, or null. */
function parseMember(value: string): StockEntry | null {
  const [flag, at] = value.split(":");
  const atMs = Number(at);
  return (flag === "0" || flag === "1") && Number.isFinite(atMs) ? { found: flag === "1", atMs } : null;
}

/** Upstash store: ZADD per pair (score = time), SET NX dedup marker, TTL trimming. */
export class UpstashStockStore implements StockReportStore {
  /**
   * Create a store.
   * @param redis - Upstash Redis client.
   */
  public constructor(private readonly redis: Redis) {}

  /** Add one report. */
  public async add(storeCode: string, drugCode: number, reporterDayKey: string, entry: StockEntry): Promise<"added" | "duplicate"> {
    return this.guard(async () => {
      const ok = await this.redis.set(`stockdup:${reporterDayKey}:${storeCode}:${String(drugCode)}`, "1", { nx: true, ex: DEDUP_TTL_SECONDS });
      if (ok === null) return "duplicate";
      const key = stockKey(storeCode, drugCode);
      await this.redis.zadd(key, { score: entry.atMs, member: member(entry) });
      await this.redis.zremrangebyscore(key, 0, entry.atMs - STOCK_REPORT_TTL_DAYS * MS_PER_DAY);
      await this.redis.expire(key, TTL_SECONDS);
      await this.redis.sadd("stock:pairs", `${storeCode}:${String(drugCode)}`);
      return "added";
    });
  }

  /** Live entries of a pair. */
  public async entries(storeCode: string, drugCode: number, nowMs: number): Promise<readonly StockEntry[]> {
    return this.guard(async () => {
      const raw = await this.redis.zrange<string[]>(stockKey(storeCode, drugCode), nowMs - STOCK_REPORT_TTL_DAYS * MS_PER_DAY, "+inf", { byScore: true });
      return liveEntries(raw.flatMap((m) => { const e = parseMember(m); return e === null ? [] : [e]; }), nowMs);
    });
  }

  /** All live pairs matching the filter. */
  public async listAll(filter: { readonly storeCode?: string; readonly drugCode?: number }, nowMs: number): Promise<readonly StockKeyEntries[]> {
    const pairs = await this.guard(() => this.redis.smembers("stock:pairs"));
    const wanted = pairs.map((p) => { const [s, d] = p.split(":"); return { storeCode: s ?? "", drugCode: Number(d) }; })
      .filter((p) => (filter.storeCode === undefined || p.storeCode === filter.storeCode) && (filter.drugCode === undefined || p.drugCode === filter.drugCode));
    const out = await Promise.all(wanted.map(async (p) => ({ ...p, entries: await this.entries(p.storeCode, p.drugCode, nowMs) })));
    return out.filter((p) => p.entries.length > 0);
  }

  /** Remove matching pairs. */
  public async clear(storeCode: string, drugCode?: number): Promise<number> {
    const pairs = await this.listAll({ storeCode, ...(drugCode === undefined ? {} : { drugCode }) }, Date.now());
    await this.guard(async () => {
      for (const p of pairs) {
        await this.redis.del(stockKey(p.storeCode, p.drugCode));
        await this.redis.srem("stock:pairs", `${p.storeCode}:${String(p.drugCode)}`);
      }
    });
    return pairs.length;
  }

  /** Run a store call, mapping failures to StockStoreError. */
  private async guard<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (error instanceof StockStoreError) throw error;
      throw new StockStoreError("STOCK_REPORTS_UNAVAILABLE", "stock store unreachable", { cause: error });
    }
  }
}
