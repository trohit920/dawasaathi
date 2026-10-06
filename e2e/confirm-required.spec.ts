/**
 * @file The confirm-before-match gate: a result URL without a confirmed reading
 * redirects to confirm; demo flows never call /api/scan.
 */
import { expect, test } from "@playwright/test";
import { countScanCalls } from "./helpers";

test("result without confirmation redirects to confirm", async ({ page }) => {
  const calls = countScanCalls(page);
  await page.goto("/en/result?demo=01");
  await page.waitForURL(/\/en\/confirm\?demo=01/u);
  await expect(page.getByRole("heading", { name: "Is this what your strip says?" })).toBeVisible();
  await expect(page.getByTestId("match-card")).toHaveCount(0);
  expect(calls()).toBe(0);
});

test("editing after confirming requires confirming again", async ({ page }) => {
  await page.goto("/en/confirm?demo=01");
  await page.getByTestId("confirm-button").click();
  await page.waitForURL(/\/result/u);
  await page.getByRole("link", { name: "Back to check the strip" }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  await page.getByLabel("Strength").fill("650");
  await page.getByRole("button", { name: "Done" }).click();
  await page.goto("/en/result");
  await page.waitForURL(/\/en\/confirm/u);
});

test("'This is wrong' tells the user to see a pharmacist and shows no match", async ({ page }) => {
  await page.goto("/en/confirm?demo=01");
  await page.getByRole("button", { name: "This is wrong" }).click();
  await expect(page.getByText("Please show this strip to your pharmacist.")).toBeVisible();
  await expect(page.getByTestId("match-card")).toHaveCount(0);
});
