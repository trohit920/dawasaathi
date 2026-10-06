/**
 * @file Local demo mode (pure). `next start` runs in production mode, where reports, stock
 * reports and photo reading need Upstash and otherwise fail closed. With LOCAL_DEMO=1 the
 * owner's own machine may use the in-memory adapters instead, but only when ALL hold:
 * - LOCAL_DEMO is exactly "1";
 * - LOCAL_DEMO_BIND is "127.0.0.1", which only `npm run demo:local` sets, together with
 *   `next start -H 127.0.0.1` so the server listens on loopback only (the Host header can be
 *   forged by any client, so it cannot be the only guard; LOCAL_DEMO without the loopback
 *   bind is unsupported);
 * - neither VERCEL nor CI is set (never on a deployment or a build server);
 * - the request's Host is localhost, 127.0.0.1 or [::1] (an extra layer).
 * LOCAL_DEMO with VERCEL set is refused and logged as an error at startup. Never for
 * deploys: the deploy-readiness check fails while LOCAL_DEMO is set.
 */

type Env = Readonly<Record<string, string | undefined>>;

/** State of the flag for a process environment. */
export type LocalDemoState = "off" | "on" | "refused";

const LOCAL_HOSTS: ReadonlySet<string> = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** The loopback address `npm run demo:local` binds to and sets in LOCAL_DEMO_BIND. */
export const LOCAL_DEMO_BIND = "127.0.0.1";

/** "on" when allowed, "refused" when requested on Vercel or CI or without the loopback bind, else "off". */
export function localDemoState(env: Env): LocalDemoState {
  if (env.LOCAL_DEMO !== "1") return "off";
  if ((env.VERCEL ?? "") !== "" || (env.CI ?? "") !== "") return "refused";
  return env.LOCAL_DEMO_BIND === LOCAL_DEMO_BIND ? "on" : "refused";
}

/** True when the request is addressed to this machine (Host header without port). */
export function isLocalRequest(request: Request): boolean {
  const host = (request.headers.get("host") ?? "").toLowerCase();
  const name = host.startsWith("[") ? host.slice(0, host.indexOf("]") + 1) : (host.split(":")[0] ?? "");
  return LOCAL_HOSTS.has(name);
}

/** True when the in-memory adapters may serve this request in production mode. */
export function localDemoAllows(env: Env, request: Request): boolean {
  return localDemoState(env) === "on" && isLocalRequest(request);
}
