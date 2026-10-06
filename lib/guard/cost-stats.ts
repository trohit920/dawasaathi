/**
 * @file Measured scan cost and the budget reservation tuned from it (c4). Every scan's
 * actual cost is counted per IST day. Once enough scans are measured (today plus
 * yesterday), a scan reserves RESERVE_MULTIPLIER times the measured mean instead of the
 * worst case, never more than the worst case and never less than MIN_RESERVE_USD.
 * Reconcile still books the actual cost, so the cap is honoured; a scan dearer than its
 * reservation can overshoot the cap by at most that difference. Store errors fall back
 * to the worst case (never a smaller reservation).
 */
import type { Redis } from "@upstash/redis";
import { toMicros } from "./budget";
import { istDate } from "./ist";

/** Scans that must be measured before the reservation is tuned. */
export const MIN_SAMPLES = 20;
/** Reservation as a multiple of the measured mean cost (covers a retry and larger images). */
export const RESERVE_MULTIPLIER = 3;
/** Lowest reservation, in USD. */
export const MIN_RESERVE_USD = 0.001;
const MICRO_PER_USD = 1_000_000;
const DAY_MS = 86_400_000;
const TTL_SECONDS = 259_200; // 72 h
/** Each day contributes [count, micros] to the MGET reply. */
const FIELDS_PER_DAY = 2;
const MICROS_OFFSET = 1;

/** Count and total micro-USD for a set of days. */
export interface CostTally {
  readonly scans: number;
  readonly micros: number;
}

/** Cost statistics port. */
export interface CostStats {
  record(actualUsd: number): Promise<void>;
  tally(): Promise<CostTally>;
}

/** Reservation for one scan from the measured tally (pure). */
export function tunedReservationUsd(worstCaseUsd: number, tally: CostTally | null): number {
  if (tally === null || tally.scans < MIN_SAMPLES) return worstCaseUsd;
  const meanUsd = tally.micros / tally.scans / MICRO_PER_USD;
  return Math.min(worstCaseUsd, Math.max(MIN_RESERVE_USD, meanUsd * RESERVE_MULTIPLIER));
}

/** IST day keys for today and yesterday. */
function recentDays(nowMs: number): [string, string] {
  return [istDate(nowMs), istDate(nowMs - DAY_MS)];
}

/** In-memory statistics (single process). */
export class MemoryCostStats implements CostStats {
  private readonly days = new Map<string, CostTally>();

  /**
   * Create statistics.
   * @param now - Clock in epoch ms (default Date.now).
   */
  public constructor(private readonly now: () => number = Date.now) {}

  /** Count one scan's actual cost. */
  public record(actualUsd: number): Promise<void> {
    const day = istDate(this.now());
    const current = this.days.get(day) ?? { scans: 0, micros: 0 };
    this.days.set(day, { scans: current.scans + 1, micros: current.micros + toMicros(actualUsd) });
    return Promise.resolve();
  }

  /** Today plus yesterday. */
  public tally(): Promise<CostTally> {
    const parts = recentDays(this.now()).map((d) => this.days.get(d) ?? { scans: 0, micros: 0 });
    return Promise.resolve(parts.reduce((a, b) => ({ scans: a.scans + b.scans, micros: a.micros + b.micros })));
  }
}

/** Upstash statistics: INCRBY counters per IST day with a 72 h TTL. */
export class UpstashCostStats implements CostStats {
  /**
   * Create statistics.
   * @param redis - Upstash Redis client.
   */
  public constructor(private readonly redis: Redis) {}

  /** Count one scan's actual cost. */
  public async record(actualUsd: number): Promise<void> {
    const day = istDate(Date.now());
    await this.redis.incrby(`cost:n:${day}`, 1);
    await this.redis.incrby(`cost:micros:${day}`, toMicros(actualUsd));
    await this.redis.expire(`cost:n:${day}`, TTL_SECONDS);
    await this.redis.expire(`cost:micros:${day}`, TTL_SECONDS);
  }

  /** Today plus yesterday. */
  public async tally(): Promise<CostTally> {
    const days = recentDays(Date.now());
    const values = await this.redis.mget<(number | string | null)[]>(...days.flatMap((d) => [`cost:n:${d}`, `cost:micros:${d}`]));
    const num = (value: number | string | null | undefined): number => Number(value ?? 0) || 0;
    const pairs = days.map((_, i) => ({ scans: num(values[FIELDS_PER_DAY * i]), micros: num(values[FIELDS_PER_DAY * i + MICROS_OFFSET]) }));
    return pairs.reduce((a, p) => ({ scans: a.scans + p.scans, micros: a.micros + p.micros }), { scans: 0, micros: 0 });
  }
}
