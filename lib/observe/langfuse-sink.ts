/**
 * @file Langfuse trace sink (I/O adapter), created only when Langfuse keys are set.
 * Registers a private OpenTelemetry provider with the Langfuse span processor and
 * records each (already redacted) scan as a generation observation.
 */
import { LangfuseSpanProcessor } from "@langfuse/otel";
import { setLangfuseTracerProvider, startObservation } from "@langfuse/tracing";
import { BasicTracerProvider } from "@opentelemetry/sdk-trace-base";
import { redactTrace, type ScanTrace, type TraceSink } from "./trace";

/** True when both Langfuse keys are present. */
export function langfuseConfigured(env: Readonly<Record<string, string | undefined>>): boolean {
  return Boolean(env.LANGFUSE_PUBLIC_KEY) && Boolean(env.LANGFUSE_SECRET_KEY);
}

/** Sink exporting redacted traces to Langfuse. */
export class LangfuseSink implements TraceSink {
  /** Register the Langfuse span processor on a private provider (keys read from env). */
  public constructor() {
    // Serverless functions may freeze right after the response, so spans are exported at once.
    const provider = new BasicTracerProvider({ spanProcessors: [new LangfuseSpanProcessor({ exportMode: "immediate" })] });
    setLangfuseTracerProvider(provider);
  }

  /** Export one trace (redacted again defensively). */
  public record(trace: ScanTrace): void {
    const safe = redactTrace(trace);
    const generation = startObservation(
      safe.name,
      {
        model: safe.model,
        input: safe.input,
        output: safe.output,
        usageDetails: { input: safe.usage.inputTokens, output: safe.usage.outputTokens },
        metadata: { promptVersion: safe.promptVersion, latencyMs: safe.latencyMs, status: safe.status },
      },
      { asType: "generation" },
    );
    generation.end();
  }
}
