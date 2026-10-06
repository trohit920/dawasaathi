/**
 * @file Per-install id: created once, reused, regenerated when tampered, absent when storage throws.
 */
import { afterEach, expect, test, vi } from "vitest";
import { INSTALL_ID_HEADER } from "../../guard/install-header";
import { installId, installIdHeaders } from "../install-id";

/** A minimal localStorage stand-in. */
function storage(initial: Record<string, string> = {}, throws = false): Storage {
  const data = new Map(Object.entries(initial));
  const guard = (): void => { if (throws) throw new DOMException("blocked", "SecurityError"); };
  return { get length() { return data.size; }, clear: () => { data.clear(); }, key: (i) => [...data.keys()][i] ?? null, getItem: (k) => { guard(); return data.get(k) ?? null; }, setItem: (k, v) => { guard(); data.set(k, v); }, removeItem: (k) => { data.delete(k); } };
}

afterEach(() => { vi.unstubAllGlobals(); });

test("an id is created once and then reused", () => {
  vi.stubGlobal("window", { localStorage: storage() });
  const first = installId();
  expect(first).toMatch(/^[A-Za-z0-9_-]{16,64}$/u);
  expect(installId()).toBe(first);
  expect(installIdHeaders()).toEqual({ [INSTALL_ID_HEADER]: first });
});

test("a tampered stored id is replaced", () => {
  vi.stubGlobal("window", { localStorage: storage({ "dawasaathi.install.v1": "bad id" }) });
  expect(installId()).not.toBe("bad id");
});

test("blocked storage sends no header", () => {
  vi.stubGlobal("window", { localStorage: storage({}, true) });
  expect(installId()).toBeNull();
  expect(installIdHeaders()).toEqual({});
});
