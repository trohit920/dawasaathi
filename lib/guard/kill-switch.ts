/**
 * @file Runtime kill switch for photo reading (B5). The env flag SCAN_DISABLED=1 needs a
 * redeploy to take effect; this switch is instant: an Upstash key read on every scan.
 * `npm run ops:kill-switch -- on|off|status` sets it. A store error counts as "on"
 * (fail closed), like the budget guard.
 */
import type { Redis } from "@upstash/redis";

/** Upstash key holding the switch ("1" means photo reading is off). */
export const KILL_SWITCH_KEY = "flag:scan_disabled";
const ON = "1";

/** Kill switch port. */
export interface KillSwitch {
  isOn(): Promise<boolean>;
}

/** Switch with a fixed state (development and tests). */
export class StaticKillSwitch implements KillSwitch {
  /**
   * Create a switch.
   * @param on - Fixed state.
   */
  public constructor(private readonly on = false) {}

  /** The fixed state. */
  public isOn(): Promise<boolean> {
    return Promise.resolve(this.on);
  }
}

/** Upstash switch; unreachable store means on (fail closed). */
export class UpstashKillSwitch implements KillSwitch {
  /**
   * Create a switch.
   * @param redis - Upstash Redis client.
   */
  public constructor(private readonly redis: Redis) {}

  /** True when the key holds "1" or the store cannot be read. */
  public async isOn(): Promise<boolean> {
    try {
      return String(await this.redis.get<string | number>(KILL_SWITCH_KEY)) === ON;
    } catch {
      return true;
    }
  }

  /** Turn photo reading off (true) or back on (false). */
  public async set(on: boolean): Promise<void> {
    if (on) await this.redis.set(KILL_SWITCH_KEY, ON);
    else await this.redis.del(KILL_SWITCH_KEY);
  }
}
