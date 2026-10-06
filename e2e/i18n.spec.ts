/**
 * @file Every locale renders: html lang, translated headline, footer disclaimer with
 * the English original, and no horizontal scroll.
 */
import { expect, test } from "@playwright/test";

const LOCALES: readonly [string, string, RegExp][] = [
  ["en", "en-IN", /[A-Za-z]/u],
  ["hi", "hi-IN", /[ऀ-ॿ]/u],
  ["mr", "mr-IN", /[ऀ-ॿ]/u],
  ["bn", "bn-IN", /[ঀ-৿]/u],
  ["ta", "ta-IN", /[஀-௿]/u],
  ["te", "te-IN", /[ఀ-౿]/u],
  ["kn", "kn-IN", /[ಀ-೿]/u],
  ["ml", "ml-IN", /[ഀ-ൿ]/u],
  ["gu", "gu-IN", /[઀-૿]/u],
];

for (const [locale, tag, script] of LOCALES) {
  test(`${locale} home renders in its script`, async ({ page }) => {
    await page.goto(`/${locale}`);
    await expect(page.locator("html")).toHaveAttribute("lang", tag);
    await expect(page.locator("h1")).toHaveText(script);
    await expect(page.locator("footer")).toContainText("Independent project, not affiliated with PMBI or the Government of India.");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test("unknown locale is a 404 page", async ({ page }) => {
  const response = await page.goto("/xx");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});
