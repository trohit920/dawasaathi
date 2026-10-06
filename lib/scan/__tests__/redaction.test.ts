/**
 * @file Redaction proof: for a full scan, the serialised trace and every log line
 * contain no data: URI, no base64 run over 100 characters and no byte of the image.
 */
import { expect, test } from "vitest";
import { redactValue } from "../../observe/trace";
import { handleScan } from "../handle-scan";
import { testDeps } from "./deps";
import { IMAGE_MARKER, scanRequest, testJpeg } from "./test-image";

const LONG_BASE64 = /[A-Za-z0-9+/=]{101,}/u;

/** Assert a serialised trace or log line carries no image bytes. */
function assertClean(text: string): void {
  expect(text).not.toContain("data:image");
  expect(text).not.toMatch(LONG_BASE64);
  expect(text).not.toContain(IMAGE_MARKER);
  expect(text).not.toContain(Buffer.from(IMAGE_MARKER).toString("base64").slice(0, 40));
}

test.each([["clean"], ["schemaInvalid"]] as const)("trace and logs of a %s scan carry no image bytes", async (first) => {
  const { deps, logs, traces } = testDeps({ script: [first, "clean"] });
  const response = await handleScan(scanRequest(testJpeg()), deps);
  expect(response.status).toBe(200);
  expect(traces.traces).toHaveLength(1);
  const trace = JSON.stringify(traces.traces);
  assertClean(trace);
  expect(trace).toContain('"redacted":true');
  expect(trace).toContain('"mime":"image/jpeg"');
  expect(logs.length).toBeGreaterThan(0);
  for (const line of logs) {
    assertClean(line);
  }
});

test.each([
  [{ image: "A".repeat(500) }],
  [{ nested: { base64: "B".repeat(300), mediaType: "image/png" } }],
  [{ text: `prefix data:image/png;base64,${"C".repeat(200)} suffix` }],
  [{ list: ["D".repeat(150)] }],
  [{ bytes: new Uint8Array(200) }],
])("redactValue removes image payloads (%#)", (value) => {
  assertClean(JSON.stringify(redactValue(value)));
});

test("composition text survives redaction", () => {
  const value = { molecule: "Amlodipine", strength_value: "5", name_as_printed: "Amlodipine Besilate IP eq. to Amlodipine 5 mg" };
  expect(redactValue(value)).toEqual(value);
});
