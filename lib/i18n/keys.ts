/**
 * @file Runtime check that a string is a known message key (for server error codes).
 */
import en from "./locales/en.json";
import type { MessageKey } from "./t";

const KEYS = new Set(Object.keys(en.messages));

/** True when the value is a message key. */
export function isMessageKey(value: string): value is MessageKey {
  return KEYS.has(value);
}
