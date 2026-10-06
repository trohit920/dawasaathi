/**
 * @file `npm run ops:kill-switch -- on|off|status`: turn photo reading off or on at once
 * through the Upstash flag (no redeploy). Needs UPSTASH_REDIS_REST_URL and _TOKEN.
 */
import { Redis } from "@upstash/redis";
import { UpstashKillSwitch } from "../lib/guard/kill-switch";
import { createLogger } from "../lib/observe/logger";

const logger = createLogger({ component: "kill-switch" });
const EXIT_USAGE = 2;
/** argv index of the command (after node and the script path). */
const COMMAND_ARG = 2;

/** Run the command. */
async function main(): Promise<void> {
  const command = process.argv[COMMAND_ARG];
  const url = process.env.UPSTASH_REDIS_REST_URL ?? "";
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? "";
  if (url === "" || token === "" || !["on", "off", "status"].includes(command ?? "")) {
    logger.error({}, "usage: set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN, then npm run ops:kill-switch -- on|off|status");
    process.exitCode = EXIT_USAGE;
    return;
  }
  const kill = new UpstashKillSwitch(new Redis({ url, token, enableTelemetry: false }));
  if (command !== "status") await kill.set(command === "on");
  logger.info({ scanDisabled: await kill.isOn() }, "photo reading kill switch");
}

void main();
