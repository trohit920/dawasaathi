/**
 * @file Scan without an API key: consent first, then a plain message linking to the demo.
 */
import { expect, test } from "@playwright/test";

test("consent gate, then unavailable message with a demo link", async ({ page }) => {
  await page.goto("/en/scan");
  await expect(page.getByTestId("consent-text")).toHaveText("DawaSaathi does not store your photo. It is sent to Anthropic (an AI service outside India) only to read the label.");
  await expect(page.locator("input[type=file]")).toHaveCount(0);
  await page.getByRole("button", { name: "I understand, continue" }).click();
  await page.locator("input[type=file]").setInputFiles("public/demo/strip-01.webp");
  await expect(page.getByTestId("scan-error")).toContainText("Reading photos is not available right now");
  await page.getByRole("link", { name: "Open demo strips" }).click();
  await page.waitForURL(/\/en\/demo/u);
});
