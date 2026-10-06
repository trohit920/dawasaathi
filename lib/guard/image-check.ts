/**
 * @file Upload validation: consent header, size cap and magic-byte type sniffing.
 * The declared content type and file name are ignored; only the bytes decide.
 */
import type { ImageMediaType } from "../media-type";

/** Consent header name and the only accepted value. */
export const CONSENT_HEADER = "x-consent";
export const CONSENT_VERSION = "v1";
/** Maximum decoded image size in bytes (3 MB). */
export const MAX_IMAGE_BYTES = 3_145_728; // 3 MiB

const hex = (text: string): number[] => Array.from(Buffer.from(text, "hex"));
const JPEG = hex("ffd8ff");
const PNG = hex("89504e470d0a1a0a");
const RIFF = hex("52494646");
const WEBP = hex("57454250");
const WEBP_TAG_OFFSET = 8;

/** Outcome of the image check. */
export type ImageCheck =
  | { readonly ok: true; readonly mediaType: ImageMediaType }
  | { readonly ok: false; readonly code: "IMAGE_TOO_LARGE" | "UNSUPPORTED_IMAGE" | "EMPTY_IMAGE" };

/** True when the bytes at offset equal the signature. */
function startsWith(bytes: Uint8Array, signature: readonly number[], offset = 0): boolean {
  return signature.every((value, i) => bytes[offset + i] === value);
}

/** Sniff the media type from magic bytes. */
export function sniffImage(bytes: Uint8Array): ImageMediaType | null {
  if (startsWith(bytes, JPEG)) {
    return "image/jpeg";
  }
  if (startsWith(bytes, PNG)) {
    return "image/png";
  }
  return startsWith(bytes, RIFF) && startsWith(bytes, WEBP, WEBP_TAG_OFFSET) ? "image/webp" : null;
}

/** Validate size and type. */
export function checkImage(bytes: Uint8Array): ImageCheck {
  if (bytes.length === 0) {
    return { ok: false, code: "EMPTY_IMAGE" };
  }
  if (bytes.length > MAX_IMAGE_BYTES) {
    return { ok: false, code: "IMAGE_TOO_LARGE" };
  }
  const mediaType = sniffImage(bytes);
  return mediaType === null ? { ok: false, code: "UNSUPPORTED_IMAGE" } : { ok: true, mediaType };
}

/** True when the consent header carries the current consent version. */
export function hasConsent(headers: Headers): boolean {
  return headers.get(CONSENT_HEADER) === CONSENT_VERSION;
}
