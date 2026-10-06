/**
 * @file Extraction through the real SDK client with a fake fetch: retries, abstention,
 * refusal and error mapping, plus the request shape sent to the API.
 */
import { describe, expect, test } from "vitest";
import { buildIndex } from "../../match/catalogue-index";
import { matchExtraction } from "../../match/match";
import { SAMPLE_PARSED } from "../../match/__tests__/helpers";
import { createAnthropicModel, DEFAULT_MODEL, type ImageInput } from "../anthropic-client";
import { MAX_OUTPUT_TOKENS } from "../cost";
import { ExtractionError } from "../errors";
import { extract } from "../extract";
import { fakeFetch, type Scripted } from "./fake-fetch";

const IMAGE: ImageInput = { base64: "/9j/AAAA", mediaType: "image/jpeg" };

/** Run extract() through the real SDK client with a scripted fake fetch. */
async function run(script: readonly Scripted[], maxRetries = 0): Promise<{ outcome: Awaited<ReturnType<typeof extract>>; calls: number }> {
  const fake = fakeFetch(script);
  const model = createAnthropicModel({ apiKey: "test-key", fetch: fake.fetch, maxRetries });
  const outcome = await extract(model, IMAGE);
  return { outcome, calls: fake.bodies.length };
}

test.each([
  ["clean read", ["clean"], "ok", 1],
  ["eq-to read", ["eqTo"], "ok", 1],
  ["unreadable fields still ok", ["unreadable"], "ok", 1],
  ["refusal abstains without retry", ["refusal", "clean"], "unreadable:REFUSED", 1],
  ["max_tokens then valid", ["maxTokens", "clean"], "ok", 2],
  ["schema invalid then valid", ["schemaInvalid", "clean"], "ok", 2],
  ["constraint invalid then valid", ["constraintInvalid", "clean"], "ok", 2],
  ["schema invalid twice abstains", ["schemaInvalid", "schemaInvalid"], "unreadable:SCHEMA_INVALID", 2],
  ["not JSON twice abstains", ["notJson", "notJson"], "unreadable:SCHEMA_INVALID", 2],
  ["max_tokens twice abstains", ["maxTokens", "maxTokens"], "unreadable:MAX_TOKENS", 2],
] as const)("%s", async (_label, script, expected, calls) => {
  const result = await run(script);
  const status = result.outcome.status === "ok" ? "ok" : `unreadable:${result.outcome.reason}`;
  expect(status).toBe(expected);
  expect(result.calls).toBe(calls);
  expect(result.outcome.usage).toHaveLength(calls);
});

test.each([
  [{ status: 429 }, "UPSTREAM_RATE_LIMITED"],
  [{ status: 401 }, "UPSTREAM_AUTH"],
  [{ status: 500 }, "UPSTREAM_ERROR"],
  [{ status: 400 }, "UPSTREAM_ERROR"],
  ["network", "UPSTREAM_UNREACHABLE"],
] as const)("SDK error %j maps to %s", async (step, code) => {
  await expect(run([step])).rejects.toSatisfy((error: unknown) => error instanceof ExtractionError && error.code === code);
});

test("SDK retries a 429 once when maxRetries is 1", async () => {
  const result = await run([{ status: 429 }, "clean"], 1);
  expect(result.outcome.status).toBe("ok");
  expect(result.calls).toBe(2);
});

describe("request shape", () => {
  test("sends model, max_tokens, system, image then text, and a strict JSON schema", async () => {
    const fake = fakeFetch(["clean"]);
    await extract(createAnthropicModel({ apiKey: "k", fetch: fake.fetch, maxRetries: 0 }), IMAGE);
    const body = fake.bodies[0] ?? {};
    expect(body.model).toBe(DEFAULT_MODEL);
    expect(body.max_tokens).toBe(MAX_OUTPUT_TOKENS);
    expect(typeof body.system).toBe("string");
    const messages = body.messages as { content: { type: string; source?: { type: string; media_type: string } }[] }[];
    expect(messages[0]?.content.map((c) => c.type)).toEqual(["image", "text"]);
    expect(messages[0]?.content[0]?.source).toMatchObject({ type: "base64", media_type: "image/jpeg" });
    const format = (body.output_config as { format: { type: string; schema: { additionalProperties: boolean } } }).format;
    expect(format.type).toBe("json_schema");
    expect(format.schema.additionalProperties).toBe(false);
  });

  test("EXTRACTION_MODEL override is sent", async () => {
    const fake = fakeFetch(["clean"]);
    await extract(createAnthropicModel({ apiKey: "k", fetch: fake.fetch, maxRetries: 0, model: "claude-haiku-4-5" }), IMAGE);
    expect(fake.bodies[0]?.model).toBe("claude-haiku-4-5");
  });
});

test("plausibility hints flag unreadable fields without changing the read", async () => {
  const { outcome } = await run(["unreadable"]);
  expect(outcome.status).toBe("ok");
  if (outcome.status === "ok") {
    expect(outcome.hints.map((h) => h.field)).toEqual(["printed_mrp_inr", "pack_count"]);
    expect(outcome.extraction.components[0]?.strength_value).toBe("500");
  }
});

test("extracted eq-to fixture feeds the matcher (T12)", async () => {
  const { outcome } = await run(["eqTo"]);
  expect(outcome.status).toBe("ok");
  if (outcome.status === "ok") {
    const result = matchExtraction(outcome.extraction, buildIndex(SAMPLE_PARSED));
    expect(result.status === "MATCH" ? result.products.map((p) => p.row.drugCode) : result.status).toEqual([1003]);
  }
});
