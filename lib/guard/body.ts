/**
 * @file Request body reading with a byte cap (shared by the API handlers). The stream is
 * cancelled as soon as the cap is exceeded, so oversized bodies are never buffered.
 */

const TEXT = new TextDecoder();

/** Read all chunks, or null as soon as more than `cap` bytes arrive. */
export async function readCappedBody(body: ReadableStream<Uint8Array> | null, cap: number): Promise<Uint8Array[] | null> {
  if (body === null) {
    return [];
  }
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      return chunks;
    }
    total += value.byteLength;
    if (total > cap) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
}

/** Outcome of reading a small JSON body. */
export type JsonBody = { readonly ok: true; readonly value: unknown } | { readonly ok: false; readonly reason: "too-large" | "not-json" };

/** Read a JSON body of at most `cap` bytes (Content-Length is checked first). */
export async function readJsonBody(request: Request, cap: number): Promise<JsonBody> {
  if (Number(request.headers.get("content-length") ?? "0") > cap) {
    await request.body?.cancel();
    return { ok: false, reason: "too-large" };
  }
  const chunks = await readCappedBody(request.body, cap);
  if (chunks === null) return { ok: false, reason: "too-large" };
  try {
    return { ok: true, value: JSON.parse(chunks.map((c) => TEXT.decode(c, { stream: true })).join("") + TEXT.decode()) as unknown };
  } catch {
    return { ok: false, reason: "not-json" };
  }
}
