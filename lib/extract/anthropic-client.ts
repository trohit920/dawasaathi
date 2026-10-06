/**
 * @file Anthropic SDK adapter: one structured-output call per invocation (I/O).
 * Uses messages.create with output_config.format (JSON schema from zodOutputFormat)
 * and validates the text with zod itself, so refusal and max_tokens stop reasons are
 * seen before any parsing (messages.parse throws on non-JSON refusal text).
 */
import type { ImageMediaType } from "../media-type";
import Anthropic, {
  APIConnectionError,
  APIConnectionTimeoutError,
  APIError,
  AuthenticationError,
  RateLimitError,
} from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { MAX_OUTPUT_TOKENS, type TokenUsage } from "./cost";
import { ExtractionError } from "./errors";
import { SYSTEM_PROMPT, USER_TEXT } from "./prompt";
import { type ModelExtraction, modelExtractionSchema } from "./schema";

/** Default model snapshot (overridable with EXTRACTION_MODEL). */
export const DEFAULT_MODEL = "claude-haiku-4-5-20251001";
/** SDK request timeout in milliseconds: two attempts must finish inside the 30 s function limit. */
export const REQUEST_TIMEOUT_MS = 12_000;
/** No SDK-level retries: extract() makes at most two attempts, so the total stays under 30 s. */
export const SDK_MAX_RETRIES = 0;

export type { ImageMediaType } from "../media-type";

/** One image to read. */
export interface ImageInput {
  readonly base64: string;
  readonly mediaType: ImageMediaType;
}

/** Outcome of one model call. */
export type ModelReply =
  | { readonly kind: "ok"; readonly extraction: ModelExtraction; readonly usage: TokenUsage }
  | { readonly kind: "schema_invalid"; readonly usage: TokenUsage }
  | { readonly kind: "refusal"; readonly usage: TokenUsage }
  | { readonly kind: "max_tokens"; readonly usage: TokenUsage };

/** Port used by extract(); tests inject fakes or a real client with a fake fetch. */
export interface ExtractionModel {
  readonly modelId: string;
  read(image: ImageInput): Promise<ModelReply>;
}

/** Options for the SDK-backed model. */
export interface AnthropicModelOptions {
  readonly apiKey: string;
  readonly model?: string;
  readonly fetch?: typeof fetch;
  readonly maxRetries?: number;
}

const OUTPUT_FORMAT = { type: "json_schema" as const, schema: zodOutputFormat(modelExtractionSchema).schema };

/** Parse model text as JSON and validate it against the schema; null when invalid. */
function parseText(text: string): ModelExtraction | null {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return null;
  }
  const result = modelExtractionSchema.safeParse(json);
  return result.success ? result.data : null;
}

/** Map SDK errors (most specific first) to ExtractionError codes. */
export function mapSdkError(error: unknown): ExtractionError {
  if (error instanceof RateLimitError) {
    return new ExtractionError("UPSTREAM_RATE_LIMITED", "model rate limited", { cause: error });
  }
  if (error instanceof AuthenticationError) {
    return new ExtractionError("UPSTREAM_AUTH", "model authentication failed", { cause: error });
  }
  if (error instanceof APIConnectionTimeoutError) {
    return new ExtractionError("UPSTREAM_TIMEOUT", "model call timed out", { cause: error });
  }
  if (error instanceof APIConnectionError) {
    return new ExtractionError("UPSTREAM_UNREACHABLE", "model unreachable", { cause: error });
  }
  if (error instanceof APIError) {
    return new ExtractionError("UPSTREAM_ERROR", `model returned HTTP ${String(error.status)}`, { cause: error });
  }
  return new ExtractionError("UPSTREAM_ERROR", "unexpected model client failure", { cause: error });
}

/** Create the SDK-backed extraction model. */
export function createAnthropicModel(options: AnthropicModelOptions): ExtractionModel {
  const client = new Anthropic({
    apiKey: options.apiKey,
    timeout: REQUEST_TIMEOUT_MS,
    maxRetries: options.maxRetries ?? SDK_MAX_RETRIES,
    ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
  });
  const modelId = options.model ?? DEFAULT_MODEL;
  return {
    modelId,
    async read(image: ImageInput): Promise<ModelReply> {
      let message: Anthropic.Message;
      try {
        message = await client.messages.create({
          model: modelId,
          max_tokens: MAX_OUTPUT_TOKENS,
          system: SYSTEM_PROMPT,
          messages: [
            {
              role: "user",
              content: [
                { type: "image", source: { type: "base64", media_type: image.mediaType, data: image.base64 } },
                { type: "text", text: USER_TEXT },
              ],
            },
          ],
          output_config: { format: OUTPUT_FORMAT },
        });
      } catch (error) {
        throw mapSdkError(error);
      }
      const usage = { inputTokens: message.usage.input_tokens, outputTokens: message.usage.output_tokens };
      if (message.stop_reason === "refusal") {
        return { kind: "refusal", usage };
      }
      if (message.stop_reason === "max_tokens") {
        return { kind: "max_tokens", usage };
      }
      const text = message.content.find((block) => block.type === "text");
      const extraction = text === undefined ? null : parseText(text.text);
      return extraction === null ? { kind: "schema_invalid", usage } : { kind: "ok", extraction, usage };
    },
  };
}
