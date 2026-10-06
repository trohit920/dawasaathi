/**
 * @file Fake fetch for the Anthropic SDK (the plan's documented unavoidable mock):
 * replays recorded-shape responses in order and records request bodies.
 */
import clean from "../__fixtures__/clean-read.json";
import constraintInvalid from "../__fixtures__/constraint-invalid.json";
import eqTo from "../__fixtures__/eq-to.json";
import maxTokens from "../__fixtures__/max-tokens.json";
import notJson from "../__fixtures__/not-json.json";
import refusal from "../__fixtures__/refusal.json";
import schemaInvalid from "../__fixtures__/schema-invalid.json";
import unreadable from "../__fixtures__/unreadable-fields.json";

/** Recorded response bodies by name. */
export const FIXTURES = { clean, eqTo, unreadable, refusal, maxTokens, schemaInvalid, constraintInvalid, notJson } as const;

/** One scripted reply: a fixture, an HTTP error status, or a network failure. */
export type Scripted = keyof typeof FIXTURES | { readonly status: number } | "network";

/** A fake fetch plus the request bodies it saw. */
export interface FakeFetch {
  readonly fetch: typeof fetch;
  readonly bodies: Record<string, unknown>[];
}

/** JSON error body in the API's error envelope shape. */
function errorBody(status: number): string {
  return JSON.stringify({ type: "error", error: { type: status === 429 ? "rate_limit_error" : "api_error", message: "scripted" } });
}

/** Build a fake fetch that replays the script in order. */
export function fakeFetch(script: readonly Scripted[]): FakeFetch {
  const bodies: Record<string, unknown>[] = [];
  let index = 0;
  const impl = (_input: unknown, init?: RequestInit): Promise<Response> => {
    bodies.push(JSON.parse(typeof init?.body === "string" ? init.body : "{}") as Record<string, unknown>);
    const step = script[Math.min(index, script.length - 1)] ?? "clean";
    index += 1;
    if (step === "network") {
      return Promise.reject(new TypeError("fetch failed"));
    }
    const headers = { "content-type": "application/json", "retry-after-ms": "1" };
    if (typeof step === "object") {
      return Promise.resolve(new Response(errorBody(step.status), { status: step.status, headers }));
    }
    return Promise.resolve(new Response(JSON.stringify(FIXTURES[step]), { status: 200, headers }));
  };
  return { fetch: impl, bodies };
}
