/**
 * @file Deploy-readiness rules (pure). A production deploy is refused while an error
 * stands; warnings are printed but allowed. Errors: no grievance contact (DPDP), no
 * Upstash (reports and the shared budget would be off), no rate-limit salt, data
 * permission not recorded (env flag and the in-code status must both say granted),
 * expired data, or LOCAL_DEMO set. Warnings: no API key or the kill switch on (photo reading off), stale data.
 */
import { type Freshness, freshness } from "../data/freshness";
import type { PermissionStatus } from "./permission";

/** One finding. */
export interface ReadinessFinding {
  readonly code: string;
  readonly message: string;
}

/** Errors block the deploy; warnings do not. */
export interface Readiness {
  readonly errors: readonly ReadinessFinding[];
  readonly warnings: readonly ReadinessFinding[];
}

/** Facts gathered by the script. */
export interface ReadinessFacts {
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly permissionStatus: PermissionStatus;
  readonly catalogueFetchedAtUtc: string | null;
  readonly now: Date;
}

/** True for a set, non-blank variable. */
function set(env: ReadinessFacts["env"], name: string): boolean {
  return (env[name] ?? "").trim() !== "";
}

/** Data age state, or null when unknown. */
function dataState(facts: ReadinessFacts): Freshness | null {
  if (facts.catalogueFetchedAtUtc === null) return null;
  try {
    return freshness(facts.catalogueFetchedAtUtc, facts.now).state;
  } catch {
    return null;
  }
}

/** Evaluate readiness. */
export function deployReadiness(facts: ReadinessFacts): Readiness {
  const { env } = facts;
  const errors: ReadinessFinding[] = [];
  const warnings: ReadinessFinding[] = [];
  if (!set(env, "GRIEVANCE_CONTACT") && !set(env, "NEXT_PUBLIC_GRIEVANCE_CONTACT")) errors.push({ code: "GRIEVANCE_CONTACT_MISSING", message: "Set GRIEVANCE_CONTACT (the grievance officer's contact, required for DPDP grievance redressal)." });
  if (!set(env, "UPSTASH_REDIS_REST_URL") || !set(env, "UPSTASH_REDIS_REST_TOKEN")) errors.push({ code: "UPSTASH_MISSING", message: "Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN: without them reports and photo reading are off in production." });
  if (!set(env, "RATE_LIMIT_SALT")) errors.push({ code: "RATE_LIMIT_SALT_MISSING", message: "Set RATE_LIMIT_SALT (random secret for hashed rate-limit keys)." });
  if (env.DATA_PERMISSION_GRANTED !== "true" || facts.permissionStatus !== "granted") errors.push({ code: "DATA_PERMISSION_NOT_RECORDED", message: "PMBI permission must be recorded: DATA_PERMISSION_GRANTED=true and DATA_PERMISSION_STATUS = \"granted\" in lib/config/permission.ts." });
  if ((env.LOCAL_DEMO ?? "") !== "") errors.push({ code: "LOCAL_DEMO_SET", message: "Unset LOCAL_DEMO: local demo mode keeps reports in memory and is never for deploys." });
  const data = dataState(facts);
  if (data === null) errors.push({ code: "DATA_MISSING", message: "No readable public/data/build-report.json, or its fetch time is invalid or in the future: run the data build on a machine with a correct clock." });
  else if (data === "expired") errors.push({ code: "DATA_EXPIRED", message: "Data is 120 days old or more: refresh before deploying." });
  else if (data === "stale") warnings.push({ code: "DATA_STALE", message: "Data is 45 days old or more: the app shows a dated banner." });
  if (!set(env, "ANTHROPIC_API_KEY")) warnings.push({ code: "SCAN_KEY_MISSING", message: "No ANTHROPIC_API_KEY: photo reading is off (typed entry and demo still work)." });
  if (["1", "true"].includes((env.SCAN_DISABLED ?? "").toLowerCase())) warnings.push({ code: "SCAN_KILL_SWITCH_ON", message: "SCAN_DISABLED is on: photo reading is off." });
  return { errors, warnings };
}

/** Parse a dotenv file (KEY=value, optional quotes, # comments). */
export function parseEnvFile(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/u)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/u.exec(line);
    if (match === null || line.trim().startsWith("#")) continue;
    const [, key = "", raw = ""] = match;
    out[key] = /^(["']).*\1$/u.test(raw) ? raw.slice(1, -1) : raw;
  }
  return out;
}
