/**
 * @file npm run media: the whole media build with no manual step. Facts, narration,
 * app capture (starts `next start` when no app is running), TTS, sound, mix, captions,
 * frame grids, final renders (system Chrome, concurrency 1), graphics, social copy
 * checks and the acceptance checks. Stops at the first failing step.
 */
import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { join } from "node:path";
import { createLogger } from "../../lib/observe/logger";
import { assertBuiltCssFresh } from "../../scripts/build-css-guard";

const ROOT = join(import.meta.dirname, "..", "..");
/** Media builds use their own port and build dir (NEXT_DIST_DIR=.next-media); 3000 is the owner's. */
const DEFAULT_PORT = "3500";
const APP_URL = process.env.APP_URL ?? `http://localhost:${DEFAULT_PORT}`;
const PYTHON = join(ROOT, ".venv", "bin", "python");
const WAIT_MS = 500;
const MAX_WAITS = 120;
const logger = createLogger({ component: "media" });

/** Steps as [label, command, args]. */
const STEPS: readonly (readonly [string, string, readonly string[]])[] = [
  ["facts", "npx", ["tsx", "media/scripts/collect-facts.ts"]],
  ["kendra dots", "npx", ["tsx", "media/scripts/collect-dots.ts"]],
  ["fill templates", "npx", ["tsx", "media/scripts/fill-facts.ts"]],
  ["app capture", "npx", ["tsx", "media/scripts/capture-app.ts"]],
  ["mcp transcript", "npx", ["tsx", "media/scripts/capture-mcp.ts"]],
  ["tts", PYTHON, ["-m", "pymedia", "tts"]],
  ["sound effects", "npx", ["tsx", "media/audio/synth.ts"]],
  ["mix", PYTHON, ["-m", "pymedia", "mix"]],
  ["music-only mix", PYTHON, ["-m", "pymedia", "music"]],
  ["captions", PYTHON, ["-m", "pymedia", "captions"]],
  ["frame grids", "npx", ["tsx", "media/scripts/render.ts", "--grids"]],
  ["final renders", "npx", ["tsx", "media/scripts/render.ts", "--final"]],
  ["graphics", "npx", ["tsx", "media/scripts/render-graphics.ts"]],
  ["social check", "npx", ["tsx", "media/scripts/check-social.ts"]],
  ["acceptance", PYTHON, ["-m", "pymedia", "verify"]],
];

/** True when the app answers. */
async function appUp(): Promise<boolean> {
  try {
    return (await fetch(`${APP_URL}/en`)).ok;
  } catch {
    return false;
  }
}

/** Start next start when needed; returns the child to stop afterwards. */
async function ensureApp(): Promise<ChildProcess | null> {
  if (await appUp()) return null;
  assertBuiltCssFresh();
  // LOCAL_DEMO=1: stock reports work on localhost without Upstash (lib/config/local-demo.ts).
  const child = spawn("npx", ["next", "start", "-H", "127.0.0.1", "-p", new URL(APP_URL).port || DEFAULT_PORT], { cwd: ROOT, stdio: "ignore", detached: true, env: { ...process.env, ANTHROPIC_API_KEY: "", LOCAL_DEMO: "1", LOCAL_DEMO_BIND: "127.0.0.1" } });
  for (let i = 0; i < MAX_WAITS && !(await appUp()); i += 1) await new Promise((r) => setTimeout(r, WAIT_MS));
  return child;
}

const app = await ensureApp();
try {
  for (const [label, command, args] of STEPS) {
    logger.info({ step: label }, "media step");
    execFileSync(command, [...args], { cwd: ROOT, stdio: "inherit" });
  }
  logger.info({ steps: STEPS.length }, "media build complete");
} finally {
  // npx starts next-server as a child: stop the whole process group, or the server outlives the build.
  if (app?.pid !== undefined) process.kill(-app.pid, "SIGTERM");
}
