/**
 * @file Live extraction smoke test against the real API (npm run test:live only).
 * Fails fast with a clear message when ANTHROPIC_API_KEY is not set. Costs money.
 */
import { expect, test } from "vitest";
import { createAnthropicModel } from "../../lib/extract/anthropic-client";
import { extract } from "../../lib/extract/extract";

const KEY = process.env.ANTHROPIC_API_KEY ?? "";
const TINY_PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

test("ANTHROPIC_API_KEY is set", () => {
  expect(KEY, "ANTHROPIC_API_KEY not set: live tests need a real key").not.toBe("");
});

test.runIf(KEY !== "")("a blank image is reported as not a medicine pack or unreadable", async () => {
  const outcome = await extract(createAnthropicModel({ apiKey: KEY }), { base64: TINY_PNG, mediaType: "image/png" });
  expect(outcome.status === "unreadable" || !outcome.extraction.is_medicine_pack || !outcome.extraction.composition_printed).toBe(true);
});
