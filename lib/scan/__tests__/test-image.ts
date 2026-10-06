/**
 * @file Handwritten test JPEG: valid magic bytes, a COM segment carrying a unique
 * 64-byte marker, and filler so its base64 form is far longer than 100 characters.
 */

/** Unique 64-byte ASCII marker searched for in traces and logs. */
export const IMAGE_MARKER = "DAWASAATHI-REDACTION-MARKER-7f3c9a1e5b2d4f6a8c0e1b3d5f7a9c2e4b6d";

const FILLER_BYTES = 900;

/** Build the test image bytes. */
export function testJpeg(): Uint8Array {
  const marker = new TextEncoder().encode(IMAGE_MARKER);
  const length = marker.length + 2;
  const header = [0xff, 0xd8, 0xff, 0xfe, length >> 8, length & 0xff];
  const filler = Array.from({ length: FILLER_BYTES }, (_, i) => (i * 37 + 11) % 251);
  return new Uint8Array([...header, ...marker, ...filler, 0xff, 0xd9]);
}

/** Build a multipart scan request. */
export function scanRequest(image: Uint8Array | null, headers: Record<string, string> = { "x-consent": "v1" }, name = "strip.jpg"): Request {
  const form = new FormData();
  if (image !== null) {
    form.append("image", new Blob([new Uint8Array(image)], { type: "image/jpeg" }), name);
  }
  return new Request("http://localhost/api/scan", { method: "POST", body: form, headers: { "x-forwarded-for": "198.51.100.9", ...headers } });
}
