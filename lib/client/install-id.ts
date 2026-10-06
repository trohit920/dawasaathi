/**
 * @file Random per-install id for rate limiting behind shared carrier IPs (I/O). It is
 * random, not derived from the device or the user, lives only in this browser's
 * localStorage, and is sent as a request header to /api/scan and /api/report. When
 * storage is blocked no header is sent and the server falls back to the IP key.
 */
import { INSTALL_ID_HEADER } from "../guard/install-header";

const KEY = "dawasaathi.install.v1";
const ID_BYTES = 16;
const VALID = /^[A-Za-z0-9_-]{16,64}$/u;

/** A new random id (base64url of 16 random bytes). */
function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(ID_BYTES));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/gu, "-").replace(/\//gu, "_").replace(/=+$/u, "");
}

/** This install's id, created on first use; null when storage is unavailable. */
export function installId(): string | null {
  try {
    const existing = window.localStorage.getItem(KEY);
    if (existing !== null && VALID.test(existing)) return existing;
    const id = newId();
    window.localStorage.setItem(KEY, id);
    return id;
  } catch {
    return null;
  }
}

/** Headers to add to /api/scan and /api/report requests. */
export function installIdHeaders(): Record<string, string> {
  const id = installId();
  return id === null ? {} : { [INSTALL_ID_HEADER]: id };
}
