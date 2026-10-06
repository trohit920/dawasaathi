/**
 * @file Locale catalogue checks: identical key sets, no empty strings, placeholders
 * preserved, review status present, and no untranslated English left behind.
 */
import { expect, test } from "vitest";
import { LOCALES } from "../config";
import { getMessages, reviewStatus } from "../t";

const EN = getMessages("en");
const KEYS = Object.keys(EN).sort();
/** Terms that legitimately stay in Latin script in every language. */
const ALLOWED_LATIN = new Set(["PMBI", "AI", "Anthropic", "JPEG", "PNG", "WebP", "MRP", "IST", "WhatsApp", "ml", "g"]);
const OTHERS = LOCALES.filter((l) => l !== "en");

test.each(LOCALES)("%s has exactly the English key set", (locale) => {
  expect(Object.keys(getMessages(locale)).sort()).toEqual(KEYS);
});

test.each(LOCALES)("%s has no empty strings", (locale) => {
  expect(Object.entries(getMessages(locale)).filter(([, v]) => v.trim() === "").map(([k]) => k)).toEqual([]);
});

test.each(OTHERS)("%s keeps every placeholder of the English text", (locale) => {
  const messages = getMessages(locale);
  const broken = KEYS.filter((key) => {
    const want = (EN[key as keyof typeof EN].match(/\{\w+\}/gu) ?? []).sort().join();
    const got = (messages[key as keyof typeof EN].match(/\{\w+\}/gu) ?? []).sort().join();
    return want !== got;
  });
  expect(broken).toEqual([]);
});

test.each(OTHERS)("%s leaves no English words except allowlisted terms", (locale) => {
  const messages = getMessages(locale);
  const leftovers = Object.entries(messages).flatMap(([key, value]) =>
    (value.replace(/\{\w+\}/gu, "").match(/[A-Za-z]+/gu) ?? []).filter((w) => !ALLOWED_LATIN.has(w)).map((w) => `${key}:${w}`),
  );
  expect(leftovers).toEqual([]);
});

test.each(OTHERS)("%s is marked PENDING NATIVE REVIEW", (locale) => {
  expect(reviewStatus(locale)).toBe("PENDING NATIVE REVIEW");
});

test("the safety line exists in every locale", () => {
  for (const locale of LOCALES) {
    expect(getMessages(locale)["safety.line"].length).toBeGreaterThan(10);
  }
});
