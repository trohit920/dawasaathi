/**
 * @file b2: public/browser-check.js is plain ES5 (it must parse on old browsers), passes on
 * a modern runtime, and replaces the page with a plain message when a needed feature is
 * missing (simulated in an isolated VM context).
 */
import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { parse } from "acorn";
import { expect, test } from "vitest";

const SOURCE = readFileSync("public/browser-check.js", "utf8");

interface FakeNode { text: string; children: FakeNode[]; appendChild(c: FakeNode): void; setAttribute(): void; style: { cssText: string } }

/** A tiny DOM stand-in: enough for the script's createElement/appendChild/removeChild. */
function fakeDocument(): { document: Record<string, unknown>; body: FakeNode & { firstChild: FakeNode | null; removeChild(c: FakeNode): void } } {
  const node = (text = ""): FakeNode => ({ text, children: [], appendChild(c) { this.children.push(c); }, setAttribute() { /* attributes not needed */ }, style: { cssText: "" } });
  const base = node();
  const body = Object.defineProperties(base, {
    firstChild: { get: (): FakeNode | null => base.children[0] ?? null },
    removeChild: { value: (c: FakeNode): void => { base.children = base.children.filter((x) => x !== c); } },
  }) as FakeNode & { firstChild: FakeNode | null; removeChild(c: FakeNode): void };
  body.children.push(node("app shell"));
  return { document: { readyState: "complete", body, createElement: () => node(), createTextNode: (t: string) => node(t), addEventListener: () => undefined }, body };
}

/** Run the script in a fresh context; `prepare` removes features to simulate an old browser. */
function run(pathname: string, prepare: string): { tooOld: unknown; text: string[] } {
  const { document, body } = fakeDocument();
  const window: Record<string, unknown> = { location: { pathname }, fetch: () => undefined, AbortController, TextDecoder, crypto: { getRandomValues: () => undefined } };
  const context = createContext({ window, document, Intl, BigInt });
  window.BigInt = runInContext("BigInt", context);
  window.Promise = runInContext("Promise", context);
  window.Intl = Intl;
  runInContext(prepare, context);
  runInContext(SOURCE, context);
  const flatten = (n: FakeNode): string[] => [n.text, ...n.children.flatMap(flatten)].filter((t) => t !== "");
  return { tooOld: window.__dawasaathiTooOld, text: flatten(body) };
}

test("the script is ES5: it parses with ecmaVersion 5", () => {
  expect(() => parse(SOURCE, { ecmaVersion: 5 })).not.toThrow();
});

test("a modern runtime passes and the page is untouched", () => {
  expect(run("/en", "")).toEqual({ tooOld: false, text: ["app shell"] });
});

test("without String.prototype.replaceAll (Chrome before 85) the page says so in plain words", () => {
  const { tooOld, text } = run("/en/scan", "delete String.prototype.replaceAll;");
  expect(tooOld).toBe(true);
  expect(text).toEqual(["Your browser is too old for DawaSaathi. Please update Chrome, or open this page in a newer browser."]);
});

test("the message comes first in the page language, then English", () => {
  const { text } = run("/hi/kendras", "delete Object.fromEntries;");
  expect(text).toHaveLength(2);
  expect(text[0]).toContain("DawaSaathi");
  expect(text[0]).not.toContain("Your browser");
  expect(text[1]).toContain("Your browser is too old");
});
