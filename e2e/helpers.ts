/**
 * @file Shared e2e helpers: count /api/scan requests and run a demo strip to its result.
 */
import { expect, type Page } from "@playwright/test";

/** Start counting requests to /api/scan; returns a getter. */
export function countScanCalls(page: Page): () => number {
  let calls = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api/scan")) calls += 1;
  });
  return () => calls;
}

/** Open the demo gallery, try a strip by its label, confirm, and wait for the result. */
export async function runDemo(page: Page, locale: string, id: string): Promise<void> {
  await page.goto(`/${locale}/demo`);
  await page.locator("article", { hasText: `DEMO STRIP ${id}` }).getByRole("button").click();
  await page.waitForURL(new RegExp(`/${locale}/confirm\\?demo=${id}`, "u"));
  await page.getByTestId("confirm-button").click();
  await page.waitForURL(/\/result/u);
  await expect(page.getByTestId("safety-line")).toBeVisible();
}
