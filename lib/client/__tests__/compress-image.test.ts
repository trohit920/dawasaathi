/**
 * @file Image preparation: JPEG only, full 1568 px long edge, quality stepping, and
 * refusal (never the original) when preparation fails. Encoder faked; no canvas needed.
 */
import { expect, test } from "vitest";
import { encodeWithinTarget, ImageCompressError, LONG_EDGE_PX, MAX_UPLOAD_BYTES, QUALITY_STEPS, targetSize, TARGET_BYTES } from "../compress-image";

const jpeg = (bytes: number): Blob => new Blob([new Uint8Array(bytes)], { type: "image/jpeg" });

test.each([
  [4000, 3000, 1568, 1176],
  [3000, 4000, 1176, 1568],
  [1000, 800, 1000, 800],
  [1568, 1568, 1568, 1568],
])("targetSize(%d, %d) = %d x %d", (w, h, ew, eh) => {
  expect(targetSize(w, h)).toEqual({ width: ew, height: eh });
});

test("steps quality down until the JPEG fits", async () => {
  const calls: number[] = [];
  const blob = await encodeWithinTarget(4000, 3000, (_w, _h, q) => { calls.push(q); return Promise.resolve(jpeg(q > 0.7 ? TARGET_BYTES + 1 : 1000)); });
  expect(blob.size).toBe(1000);
  expect(calls).toEqual([0.85, 0.75, 0.65]);
});

test("never shrinks below a 1568 px long edge; the smallest quality is used if it is under the upload cap", async () => {
  const edges: number[] = [];
  const blob = await encodeWithinTarget(4000, 3000, (w, h, q) => { edges.push(Math.max(w, h)); return Promise.resolve(jpeg(TARGET_BYTES + Math.round(q * 1000))); });
  expect(new Set(edges)).toEqual(new Set([LONG_EDGE_PX]));
  expect(edges).toHaveLength(QUALITY_STEPS.length);
  expect(blob.size).toBe(TARGET_BYTES + 450);
});

test.each([
  ["a PNG instead of a JPEG (Safari WebP fallback)", () => Promise.resolve(new Blob([new Uint8Array(10)], { type: "image/png" }))],
  ["no blob at all", () => Promise.resolve(null)],
  ["too large at every quality", () => Promise.resolve(jpeg(MAX_UPLOAD_BYTES + 1))],
])("refuses (never uploads the original) on %s", async (_label, encode) => {
  await expect(encodeWithinTarget(4000, 3000, encode)).rejects.toBeInstanceOf(ImageCompressError);
});
