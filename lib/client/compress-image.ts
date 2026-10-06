/**
 * @file Browser-side image preparation before upload. Every photo is re-encoded as
 * JPEG through a canvas, which drops EXIF and GPS metadata. The long edge is 1568 px
 * when the source is that large (never smaller, so small composition text stays
 * readable); quality steps down until the file fits. If the photo cannot be decoded or
 * re-encoded, preparation fails and nothing is uploaded: the original file, with its
 * metadata, is never sent. The encoder is injected so the logic is testable without a
 * browser canvas. Real-device iOS testing is an owner action.
 */
import { DawaSaathiError } from "../errors";

/** Long-edge size in pixels (Claude vision guidance for best accuracy/cost). */
export const LONG_EDGE_PX = 1568;
/** Preferred upload size in bytes. */
export const TARGET_BYTES = 1_258_291; // floor(1.2 MiB)
/** Hard ceiling: the server rejects anything above 3 MiB. */
export const MAX_UPLOAD_BYTES = 3_145_728;
/** Output media type: JPEG everywhere (Safari cannot encode WebP from a canvas). */
export const OUTPUT_TYPE = "image/jpeg";
const QUALITY_START = 0.85;
const QUALITY_DECREMENT = 0.1;
const QUALITY_STEP_COUNT = 5;
const QUALITY_DECIMALS = 2;
/** Quality steps tried in order (0.85 down to 0.45). */
export const QUALITY_STEPS: readonly number[] = Array.from({ length: QUALITY_STEP_COUNT }, (_, i) => Number((QUALITY_START - i * QUALITY_DECREMENT).toFixed(QUALITY_DECIMALS)));

/** The photo could not be prepared; it must not be uploaded. */
export class ImageCompressError extends DawaSaathiError {}

/** Target size keeping aspect ratio; never upscales. */
export function targetSize(width: number, height: number, longEdge: number = LONG_EDGE_PX): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= longEdge || longest === 0) {
    return { width, height };
  }
  const scale = longEdge / longest;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Encodes pixels at a size and quality (canvas in the browser, a fake in tests). */
export type Encoder = (width: number, height: number, quality: number) => Promise<Blob | null>;

/** Try quality steps at the full target size; the first JPEG within TARGET_BYTES wins. */
export async function encodeWithinTarget(width: number, height: number, encode: Encoder, target: number = TARGET_BYTES): Promise<Blob> {
  const size = targetSize(width, height);
  let smallest: Blob | null = null;
  for (const quality of QUALITY_STEPS) {
    const blob = await encode(size.width, size.height, quality);
    if (blob?.type !== OUTPUT_TYPE) {
      throw new ImageCompressError("ENCODE_FAILED", `encoder returned ${blob?.type ?? "nothing"}`);
    }
    if (blob.size <= target) return blob;
    if (smallest === null || blob.size < smallest.size) smallest = blob;
  }
  if (smallest === null || smallest.size > MAX_UPLOAD_BYTES) {
    throw new ImageCompressError("TOO_LARGE", "photo is too large even at the lowest quality");
  }
  return smallest;
}

/** Browser entry: decode a picked file and re-encode it as JPEG; throws ImageCompressError. */
export async function compressImage(file: Blob): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch (error) {
    throw new ImageCompressError("DECODE_FAILED", "photo could not be decoded", { cause: error });
  }
  const canvas = document.createElement("canvas");
  const encode: Encoder = (width, height, quality) => {
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, width, height);
    return new Promise((resolve) => { canvas.toBlob(resolve, OUTPUT_TYPE, quality); });
  };
  try {
    return await encodeWithinTarget(bitmap.width, bitmap.height, encode);
  } finally {
    bitmap.close();
  }
}
