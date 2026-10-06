/**
 * @file Demo flow end to end: gallery, confirm, result, with zero /api/scan calls.
 */
import { expect, test } from "@playwright/test";
import { countScanCalls, runDemo } from "./helpers";

test("demo strip 01 reaches an exact match with savings, safety line and IST fetch date", async ({ page }) => {
  const calls = countScanCalls(page);
  await runDemo(page, "en", "01");
  await expect(page.getByTestId("match-card")).toContainText("Paracetamol Tablets IP 500 mg");
  await expect(page.getByTestId("match-card")).toContainText("Drug code 23");
  await expect(page.getByTestId("savings-counter")).toBeVisible();
  await expect(page.getByTestId("fetched-ist")).toContainText("IST");
  await expect(page.getByTestId("demo-badge").first()).toHaveText("Illustrative demo: synthetic image");
  await expect(page.getByText("Illustrative MRP (demo)")).toBeVisible();
  expect(calls()).toBe(0);
});

test("a demo strip without MRP shows the generic price only, no percentage", async ({ page }) => {
  await runDemo(page, "en", "11");
  await expect(page.getByTestId("match-card")).toContainText("MRP was not read from the strip");
  await expect(page.getByTestId("savings-counter")).toHaveCount(0);
});

test("slip shows the matched generic and drug code after a demo", async ({ page }) => {
  await runDemo(page, "en", "02");
  await page.getByRole("link", { name: "Make a slip for the pharmacist" }).click();
  await expect(page.getByTestId("slip")).toContainText("Drug code 417");
  await expect(page.getByRole("link", { name: "Share on WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/\?text=/u);
});
