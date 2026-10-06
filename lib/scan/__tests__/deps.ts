/**
 * @file Test ScanDeps builder with in-memory guards and captured logs and traces.
 */
import { Writable } from "node:stream";
import { createAnthropicModel, type ExtractionModel } from "../../extract/anthropic-client";
import { fakeFetch, type Scripted } from "../../extract/__tests__/fake-fetch";
import { MemoryBudgetGuard } from "../../guard/budget";
import { MemoryRateLimiter } from "../../guard/rate-limit";
import { createLogger } from "../../observe/logger";
import { MemorySink, redactingSink } from "../../observe/trace";
import type { ScanDeps } from "../handle-scan";

/** Deps plus captured output. */
export interface TestDeps {
  readonly deps: ScanDeps;
  readonly logs: string[];
  readonly traces: MemorySink;
}

/** Options for test deps. */
export interface TestDepsOptions {
  readonly script?: readonly Scripted[] | null;
  readonly capUsd?: number;
  readonly model?: ExtractionModel;
}

/** Build deps; script null means no API key (model unavailable). */
export function testDeps(options: TestDepsOptions = {}): TestDeps {
  const logs: string[] = [];
  const stream = new Writable({ write(chunk: Buffer, _e, cb): void { logs.push(chunk.toString("utf8")); cb(); } });
  const traces = new MemorySink();
  const script: readonly Scripted[] | null = options.script === undefined ? ["clean"] : options.script;
  const model = options.model ?? (script === null ? null : createAnthropicModel({ apiKey: "k", fetch: fakeFetch(script).fetch, maxRetries: 0 }));
  return {
    deps: {
      model,
      rateLimiter: new MemoryRateLimiter(),
      budget: new MemoryBudgetGuard(options.capUsd ?? 1),
      trace: redactingSink(traces),
      logger: createLogger({ component: "test", destination: stream }),
      salt: "test-salt",
    },
    logs,
    traces,
  };
}
