/**
 * @file Non-match outcomes: the strength trap shows a reason only (no product, no drug
 * code), the unknown molecule shows not-in-list, and a corrected strength abstains.
 */
import { expect, test } from "@playwright/test";
import { runDemo } from "./helpers";

test("strength trap (paracetamol 325) shows no safe match and no product", async ({ page }) => {
  await runDemo(page, "en", "08");
  await expect(page.getByTestId("no-safe-match")).toContainText("strength");
  await expect(page.getByTestId("match-card")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("Drug code");
});

test("unknown molecule shows not in the list", async ({ page }) => {
  await runDemo(page, "en", "09");
  await expect(page.getByTestId("not-in-catalogue")).toBeVisible();
  await expect(page.locator("main")).not.toContainText("Drug code");
});

/** The vocabulary phrase for eye drops, as the S4 form list shows it. */
const EYE_DROPS = "Eye drops";

test("a medicine named only in an unparsed list row: cannot verify, no product, slip primary", async ({ page }) => {
  await page.goto("/en/confirm?demo=09");
  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  await page.getByLabel("Salt name").fill("Natamycin");
  await page.getByLabel("Strength", { exact: true }).fill("5");
  await page.getByLabel("Unit", { exact: true }).selectOption("% w/v");
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByLabel("Form").selectOption({ label: EYE_DROPS });
  await page.getByTestId("confirm-button").click();
  await expect(page.getByTestId("cannot-verify")).toContainText("The Jan Aushadhi list may include this medicine, but DawaSaathi cannot confirm an exact match.");
  await expect(page.locator("main")).not.toContainText("Drug code");
  await expect(page.locator("main")).not.toContainText("Rs ");
  await expect(page.getByTestId("action-slip")).toHaveClass(/bg-brand(?!-)/u);
  await expect(page.getByTestId("safety-line")).toBeVisible();
});

test("user-corrected strength that no product has gives no safe match", async ({ page }) => {
  await page.goto("/en/confirm?demo=11");
  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  await page.getByLabel("Strength").fill("15");
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByTestId("confirm-button").click();
  await expect(page.getByTestId("no-safe-match")).toBeVisible();
});

for (const [id, card] of [["08", "no-safe-match"], ["09", "not-in-catalogue"]] as const) {
  test(`without an exact match (demo ${id}) the slip is primary and Kendras is secondary`, async ({ page }) => {
    await runDemo(page, "en", id);
    await expect(page.getByTestId(card)).toBeVisible();
    const order = await page.locator("[data-testid^=action-]").evaluateAll((els) => els.map((el) => el.getAttribute("data-testid")));
    expect(order).toEqual(["action-slip", "action-kendras"]);
    await expect(page.getByTestId("action-slip")).toHaveClass(/bg-brand/u);
    await expect(page.getByTestId("action-kendras")).not.toHaveClass(/bg-brand(\s|$)/u);
  });
}

test("with an exact match Kendras is primary", async ({ page }) => {
  await runDemo(page, "en", "01");
  await expect(page.getByTestId("match-card")).toBeVisible();
  const order = await page.locator("[data-testid^=action-]").evaluateAll((els) => els.map((el) => el.getAttribute("data-testid")));
  expect(order).toEqual(["action-kendras", "action-slip"]);
});
