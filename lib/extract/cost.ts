/**
 * @file Cost model for one extraction (USD), used to reserve budget before a call.
 * Prices per model from the Claude API model table cached 2026-09-25
 * (lib/extract/prices.json). A model id that is not in the table has no pricing, and the
 * scan route refuses to run it. The estimate is a ceiling, not a forecast.
 */

import prices from "./prices.json";

/** Price table date (shared with evals/ via prices.json). */
export const PRICES_AS_OF = "2026-09-25";
const PER_MILLION = 1_000_000;
const SNAPSHOT_SUFFIX = /-\d{8}$/u;
/** Output cap per call (also the request max_tokens). */
export const MAX_OUTPUT_TOKENS = 1024;
/** Ceiling on input tokens per call: image (long edge 1568 px) plus prompt, generous. */
export const MAX_INPUT_TOKENS = 4000;
/** One call plus one retry on schema failure. */
export const MAX_ATTEMPTS = 2;

/** USD per token for one model. */
export interface ModelPricing {
  readonly model: string;
  readonly inputUsdPerToken: number;
  readonly outputUsdPerToken: number;
}

/** Token usage of one call. */
export interface TokenUsage {
  readonly inputTokens: number;
  readonly outputTokens: number;
}

const TABLE: Readonly<Record<string, { readonly input: number; readonly output: number }>> = prices.per_million_tokens;

/** Pricing for a model id (dated snapshots resolve to their family), or null when unknown. */
export function pricingFor(modelId: string): ModelPricing | null {
  const family = modelId.replace(SNAPSHOT_SUFFIX, "");
  const row = TABLE[family];
  return row === undefined ? null : { model: family, inputUsdPerToken: row.input / PER_MILLION, outputUsdPerToken: row.output / PER_MILLION };
}

/** Worst-case USD for one scan (all attempts at the ceilings). */
export function estimateMaxCostUsd(pricing: ModelPricing, attempts: number = MAX_ATTEMPTS): number {
  return attempts * (MAX_INPUT_TOKENS * pricing.inputUsdPerToken + MAX_OUTPUT_TOKENS * pricing.outputUsdPerToken);
}

/** Actual USD for the given calls. */
export function actualCostUsd(pricing: ModelPricing, usage: readonly TokenUsage[]): number {
  return usage.reduce((sum, u) => sum + u.inputTokens * pricing.inputUsdPerToken + u.outputTokens * pricing.outputUsdPerToken, 0);
}
