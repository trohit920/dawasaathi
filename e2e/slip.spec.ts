/**
 * @file Fix-3 UI checks: demo slip marker (screen, print, WhatsApp), header hidden in
 * print, unverified Kendras listed without distance, stale list cleared on a bad PIN,
 * confirm demoted after "This is wrong", camera controls demoted when unavailable.
 */
import { expect, test } from "@playwright/test";
import { runDemo } from "./helpers";

const DEMO_MARKER = "Illustrative demo, not a real medicine";

test("demo slip carries the marker on screen, in print and in the WhatsApp text", async ({ page }) => {
  await runDemo(page, "en", "02");
  await page.goto("/en/slip");
  await expect(page.getByTestId("slip-demo-marker")).toHaveText(DEMO_MARKER);
  await expect(page.getByRole("link", { name: "Share on WhatsApp" })).toBeVisible();
  await expect(page.getByTestId("slip")).toContainText("Drug code");
  const share = new URL((await page.getByRole("link", { name: "Share on WhatsApp" }).getAttribute("href")) ?? "").searchParams.get("text") ?? "";
  expect(share.startsWith(`[${DEMO_MARKER}]`)).toBe(true);
  expect(share).toContain("Drug code");
  await page.emulateMedia({ media: "print" });
  await expect(page.getByTestId("slip-demo-marker")).toBeVisible();
  await expect(page.locator("header")).toBeHidden();
  await expect(page.getByRole("button", { name: "Print" })).toBeHidden();
});

test("the Kendra count shows verified and unverified numbers", async ({ page }) => {
  await page.goto("/en/kendras");
  await expect(page.getByText(/^[\d,]+ with verified location, [\d,]+ location unverified, fetched /u)).toBeVisible();
});

test("evals page formats every rate as a percentage and counts as integers", async ({ page }) => {
  await page.goto("/en/evals");
  const rates = page.locator("li", { hasText: "synthetic_positive_recall" });
  await expect(rates.locator("p").first()).toHaveText(/^\d+\.\d{2}%$/u);
  await expect(page.locator("li", { hasText: "catalogue_parse_coverage" }).locator("p").first()).toHaveText(/^\d+\.\d{2}%$/u);
  await expect(page.locator("li", { hasText: "matcher_false_matches_negative" }).locator("p").first()).toHaveText(/^[\d,]+$/u);
});

// 132001 (Karnal): two Kendras whose points lie outside their stated district (fix-11 rules).
test("a PIN with mislocated Kendras lists them separately with no distance", async ({ page }) => {
  await page.goto("/en/kendras");
  await page.getByLabel("PIN code").fill("132001");
  await page.getByRole("button", { name: "Search" }).click();
  const unverified = page.getByTestId("unverified-kendras");
  await expect(unverified).toContainText("Location unverified");
  await expect(unverified).not.toContainText("km");
  await expect(page.locator("ol li").first()).toBeVisible();
  const unverifiedBox = await unverified.boundingBox();
  const rankedBox = await page.locator("ol").boundingBox();
  expect((unverifiedBox?.y ?? Infinity) < (rankedBox?.y ?? 0)).toBe(true);
});

test("an invalid PIN clears the previous list", async ({ page }) => {
  await page.goto("/en/kendras");
  await page.getByLabel("PIN code").fill("110001");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.locator("ol li").first()).toBeVisible();
  await page.getByLabel("PIN code").fill("12");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.locator("ol li")).toHaveCount(0);
});

test("after 'This is wrong' the advice comes first and confirm is demoted", async ({ page }) => {
  await page.goto("/en/demo");
  await page.locator("article", { hasText: "DEMO STRIP 02" }).getByRole("button").click();
  await page.waitForURL(/\/en\/confirm/u);
  await expect(page.getByTestId("confirm-button")).toHaveClass(/bg-brand/u);
  await page.getByRole("button", { name: "This is wrong" }).click();
  await expect(page.getByTestId("wrong-advice")).toBeVisible();
  await expect(page.getByTestId("confirm-button")).not.toHaveClass(/bg-brand(?!-)/u);
  await expect(page.getByRole("button", { name: "This is wrong" })).toHaveCount(0);
});

test("when photo reading is unavailable the demo link is primary and camera controls are demoted", async ({ page }) => {
  await page.goto("/en/scan");
  await page.getByRole("button", { name: "I understand, continue" }).click();
  await expect(page.getByTestId("capture-file")).toHaveClass(/bg-brand/u);
  await page.locator("input[type=file]").setInputFiles("public/demo/strip-01.webp");
  await expect(page.getByTestId("scan-error")).toBeVisible();
  await expect(page.getByTestId("capture-file")).not.toHaveClass(/bg-brand(?!-)/u);
  const demoBox = await page.getByRole("link", { name: "Open demo strips" }).boundingBox();
  const fileBox = await page.getByTestId("capture-file").boundingBox();
  expect((demoBox?.y ?? Infinity) < (fileBox?.y ?? 0)).toBe(true);
});

test("R5-m2: without an exact match the slip asks for help and lists the composition", async ({ page }) => {
  await runDemo(page, "en", "08");
  await page.goto("/en/slip");
  await expect(page.getByTestId("slip-ask")).toHaveText("Please help me find the Jan Aushadhi generic for:");
  await expect(page.getByTestId("slip")).toContainText("Composition on my strip");
  await expect(page.getByTestId("slip")).not.toContainText("Drug code");
});
