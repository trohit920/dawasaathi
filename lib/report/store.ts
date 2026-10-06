/**
 * @file Storage for structured reports (I/O adapters behind one port). Memory for tests;
 * a local JSONL file for development (so `npm run reports:list` can read what the dev
 * server received); Upstash (a capped Redis list) in production. Reports hold only the
 * validated contract fields plus the server receive time; no IP or install id.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Redis } from "@upstash/redis";
import { DawaSaathiError } from "../errors";
import { istDate } from "../guard/ist";
import type { ReportBody } from "./schema";

/** A stored report. */
export interface StoredReport extends ReportBody {
  readonly receivedAtUtc: string;
}

/** Report storage port. */
export interface ReportStore {
  save(report: StoredReport): Promise<void>;
  /** Stored reports, newest first. */
  list(): Promise<StoredReport[]>;
}

/** The store could not save (maps to 503 REPORTS_UNAVAILABLE). */
export class ReportStoreError extends DawaSaathiError {}

/** Most reports kept; older ones are trimmed (export them before this fills). */
export const MAX_STORED_REPORTS = 10_000;
/** Redis list key. */
export const REPORTS_KEY = "reports:v1";
const LAST_INDEX_OFFSET = 1;

/** In-memory store (single process, development and tests). */
export class MemoryReportStore implements ReportStore {
  public readonly reports: StoredReport[] = [];

  /** Keep the report, dropping the oldest beyond the cap. */
  public save(report: StoredReport): Promise<void> {
    this.reports.push(report);
    if (this.reports.length > MAX_STORED_REPORTS) this.reports.shift();
    return Promise.resolve();
  }

  /** Newest first. */
  public list(): Promise<StoredReport[]> {
    return Promise.resolve([...this.reports].reverse());
  }
}

/** Default development file (gitignored). */
export const DEV_REPORTS_FILE = ".local/reports.jsonl";

/** Development store: one JSON line per report in a local file. */
export class FileReportStore implements ReportStore {
  /**
   * Create a store.
   * @param path - JSONL file path (default DEV_REPORTS_FILE).
   */
  public constructor(private readonly path: string = DEV_REPORTS_FILE) {}

  /** Append one report. */
  public save(report: StoredReport): Promise<void> {
    try {
      mkdirSync(dirname(this.path), { recursive: true });
      appendFileSync(this.path, `${JSON.stringify(report)}\n`);
      return Promise.resolve();
    } catch (error) {
      return Promise.reject(new ReportStoreError("REPORTS_UNAVAILABLE", "report file not writable", { cause: error }));
    }
  }

  /** Newest first; unreadable lines are skipped. */
  public list(): Promise<StoredReport[]> {
    if (!existsSync(this.path)) return Promise.resolve([]);
    const rows = readFileSync(this.path, "utf8").split("\n").filter((l) => l.trim() !== "").flatMap((line): StoredReport[] => {
      try {
        return [JSON.parse(line) as StoredReport];
      } catch {
        return [];
      }
    });
    return Promise.resolve(rows.reverse());
  }
}

/** Reports kept per IST day in Upstash (a flood on one day cannot evict other days). */
export const MAX_REPORTS_PER_DAY = 2000;
/** Days a day list is kept in Upstash (export with reports:list --json before then). */
export const REPORT_RETENTION_DAYS = 400;
/** Days read back by list() (covers the weekly review with margin). */
export const DEFAULT_LIST_DAYS = 35;
const SECONDS_PER_DAY = 86_400;
const MS_PER_DAY = 86_400_000;

/** Day list key for an IST day. */
export function reportDayKey(day: string): string {
  return `${REPORTS_KEY}:${day}`;
}

/** Upstash store: one capped list per IST day, LPUSH then LTRIM to MAX_REPORTS_PER_DAY. */
export class UpstashReportStore implements ReportStore {
  /**
   * Create a store.
   * @param redis - Upstash Redis client.
   * @param now - Clock in epoch ms (default Date.now).
   */
  public constructor(private readonly redis: Redis, private readonly now: () => number = Date.now) {}

  /** Save one report; any store error raises ReportStoreError. */
  public async save(report: StoredReport): Promise<void> {
    try {
      const key = reportDayKey(istDate(this.now()));
      await this.redis.lpush(key, JSON.stringify(report));
      await this.redis.ltrim(key, 0, MAX_REPORTS_PER_DAY - LAST_INDEX_OFFSET);
      await this.redis.expire(key, REPORT_RETENTION_DAYS * SECONDS_PER_DAY);
    } catch (error) {
      throw new ReportStoreError("REPORTS_UNAVAILABLE", "report store unreachable", { cause: error });
    }
  }

  /** The last DEFAULT_LIST_DAYS IST days, newest first. */
  public async list(): Promise<StoredReport[]> {
    try {
      const days = Array.from({ length: DEFAULT_LIST_DAYS }, (_, i) => istDate(this.now() - i * MS_PER_DAY));
      const lists = await Promise.all(days.map((d) => this.redis.lrange<StoredReport | string>(reportDayKey(d), 0, MAX_REPORTS_PER_DAY - LAST_INDEX_OFFSET)));
      return lists.flat().map((r) => (typeof r === "string" ? (JSON.parse(r) as StoredReport) : r));
    } catch (error) {
      throw new ReportStoreError("REPORTS_UNAVAILABLE", "report store unreachable", { cause: error });
    }
  }
}
