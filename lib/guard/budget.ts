/**
 * @file Daily API budget guard (IST day), reserve-before-call then reconcile.
 * Amounts are integer micro-USD so concurrent reservations add exactly; a reservation
 * that would cross the cap is refused, so concurrent callers can never exceed it.
 * Upstash adapter uses atomic INCRBY with a 36 h TTL and fails closed on errors.
 */
import type { Redis } from "@upstash/redis";
import { GuardUnavailableError } from "./errors";
import { istDate } from "./ist";

/** Default daily cap in USD when DAILY_BUDGET_USD is unset. */
export const DEFAULT_DAILY_BUDGET_USD = 1.0;
const MICRO_PER_USD = 1_000_000;
/** Absorbs binary float error such as 0.003 * 1e6 = 3000.0000000000005. */
const FLOAT_EPSILON = 0.000_001;
const TTL_SECONDS = 129_600; // 36 h

/** A granted reservation. */
export interface Reservation {
  readonly day: string;
  readonly micros: number;
}

/** Budget guard port. */
export interface BudgetGuard {
  reserve(maxUsd: number): Promise<Reservation | null>;
  reconcile(reservation: Reservation, actualUsd: number): Promise<void>;
}

/** Convert USD to integer micro-USD, rounding up so estimates are never understated. */
export function toMicros(usd: number): number {
  return Math.ceil(usd * MICRO_PER_USD - FLOAT_EPSILON);
}

/** Parse DAILY_BUDGET_USD; invalid or negative values fall back to the default. */
export function parseBudget(raw: string | undefined): number {
  const value = raw === undefined || raw.trim() === "" ? Number.NaN : Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : DEFAULT_DAILY_BUDGET_USD;
}

/** In-memory guard (single process). */
export class MemoryBudgetGuard implements BudgetGuard {
  private readonly spent = new Map<string, number>();
  private readonly capMicros: number;

  /**
   * Create a guard.
   * @param capUsd - Daily cap in USD.
   * @param now - Clock in epoch ms (default Date.now).
   */
  public constructor(capUsd: number, private readonly now: () => number = Date.now) {
    this.capMicros = toMicros(capUsd);
  }

  /** Reserve the worst-case cost or refuse. */
  public reserve(maxUsd: number): Promise<Reservation | null> {
    const day = istDate(this.now());
    const micros = toMicros(maxUsd);
    const current = this.spent.get(day) ?? 0;
    if (current + micros > this.capMicros) {
      return Promise.resolve(null);
    }
    this.spent.set(day, current + micros);
    return Promise.resolve({ day, micros });
  }

  /** Replace the reservation by the actual cost. */
  public reconcile(reservation: Reservation, actualUsd: number): Promise<void> {
    const current = this.spent.get(reservation.day) ?? 0;
    this.spent.set(reservation.day, Math.max(0, current - reservation.micros + toMicros(actualUsd)));
    return Promise.resolve();
  }

  /** Spent micro-USD for an IST day (tests and diagnostics). */
  public spentMicros(day: string): number {
    return this.spent.get(day) ?? 0;
  }
}

/** Upstash guard: INCRBY then roll back if over the cap. */
export class UpstashBudgetGuard implements BudgetGuard {
  private readonly capMicros: number;

  /**
   * Create a guard.
   * @param redis - Upstash Redis client.
   * @param capUsd - Daily cap in USD.
   */
  public constructor(private readonly redis: Redis, capUsd: number) {
    this.capMicros = toMicros(capUsd);
  }

  /** Reserve atomically; fail closed on store errors. */
  public async reserve(maxUsd: number): Promise<Reservation | null> {
    const day = istDate(Date.now());
    const key = `budget:${day}`;
    const micros = toMicros(maxUsd);
    try {
      const total = await this.redis.incrby(key, micros);
      await this.redis.expire(key, TTL_SECONDS);
      if (total > this.capMicros) {
        await this.redis.incrby(key, -micros);
        return null;
      }
      return { day, micros };
    } catch (error) {
      throw new GuardUnavailableError("BUDGET_UNAVAILABLE", "budget store unreachable", { cause: error });
    }
  }

  /** Adjust the reservation to the actual cost. */
  public async reconcile(reservation: Reservation, actualUsd: number): Promise<void> {
    try {
      await this.redis.incrby(`budget:${reservation.day}`, toMicros(actualUsd) - reservation.micros);
    } catch (error) {
      throw new GuardUnavailableError("BUDGET_UNAVAILABLE", "budget store unreachable", { cause: error });
    }
  }
}
