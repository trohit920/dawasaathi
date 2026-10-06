/**
 * @file Tests that the logger redacts image payloads and cookies.
 */
import { Writable } from "node:stream";
import { expect, test } from "vitest";
import { createLogger, REDACTED_CENSOR } from "@/lib/observe/logger";

const SECRET_IMAGE = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB_unique_marker_9f3a";

/** Writable stream that records every log line. */
function captureLines(): { lines: string[]; stream: Writable } {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _encoding, callback): void {
      lines.push(chunk.toString("utf8"));
      callback();
    },
  });
  return { lines, stream };
}

test.each([
  ["nested image", { payload: { image: SECRET_IMAGE } }],
  ["nested base64", { payload: { base64: SECRET_IMAGE } }],
  ["top-level image", { image: SECRET_IMAGE }],
  ["cookie header", { req: { headers: { cookie: SECRET_IMAGE } } }],
])("redacts %s", (_label, fields) => {
  const { lines, stream } = captureLines();
  const logger = createLogger({ component: "test", destination: stream });
  logger.info(fields, "scan received");
  const output = lines.join("");
  expect(output).not.toContain(SECRET_IMAGE);
  expect(output).toContain(REDACTED_CENSOR);
});

test("adds the component name to every line", () => {
  const { lines, stream } = captureLines();
  createLogger({ component: "matcher", destination: stream }).info("ready");
  const parsed = JSON.parse(lines[0] ?? "{}") as { component?: string; msg?: string };
  expect(parsed.component).toBe("matcher");
  expect(parsed.msg).toBe("ready");
});
