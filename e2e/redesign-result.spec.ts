/**
 * @file Redesign, result and slip: the two-strips comparison (only for a real comparison,
 * linear scale, label in view, announced once), data version line, data-age banner and the
 * expired state, My list with a combined slip, and the slip's save and report actions.
 */
import { expect, test } from "@playwright/test";
import { runDemo } from "./helpers";

/** Catalogue fetch time of the bundled snapshot (public/data/catalogue.json). */
const FETCHED = Date.parse("2026-10-04T15:17:13Z");
const DAY_MS = 86_400_000;
const STALE_DAYS = 60;
const EXPIRED_DAYS = 130;
/** Days before the fetch for the future-timestamp case. */
const FUTURE_DAYS = 3;
/** Strip 01: illustrative MRP Rs 3.00 per unit, generic Rs 0.66 per unit. */
const STRIP_01_FRACTION = 0.22;

test("demo 01: two strips on one linear scale, with the MRP label in the same view", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await runDemo(page, "en", "01");
  const counter = page.getByTestId("savings-counter");
  await expect(counter).toContainText("Illustrative MRP (demo)");
  const fractions = await counter.locator("[data-fraction]").evaluateAll((els) => els.map((el) => Number(el.getAttribute("data-fraction"))));
  expect(fractions).toHaveLength(2);
  expect(fractions[0]).toBe(1);
  expect(fractions[1]).toBeCloseTo(STRIP_01_FRACTION, 2);
  await expect(page.getByTestId("savings-price")).toHaveText("Rs 0.66");
  await expect(page.getByTestId("savings-announce")).toContainText("You save Rs 2.34 per unit");
});

test("demo 11 (no MRP): no bars and no percentage anywhere", async ({ page }) => {
  await runDemo(page, "en", "11");
  await expect(page.locator("[data-fraction]")).toHaveCount(0);
  await expect(page.getByTestId("match-card")).not.toContainText("%");
});

test("S5 and the slip show the data version line", async ({ page }) => {
  await runDemo(page, "en", "02");
  await expect(page.getByTestId("data-version")).toHaveText(/^Data: Jan Aushadhi list of .+ \(version \d{8}T\d{6}Z\)$/u);
  await page.goto("/en/slip");
  await expect(page.getByTestId("slip").getByTestId("data-version")).toBeVisible();
  await expect(page.getByTestId("slip-save")).toBeVisible();
  await expect(page.getByTestId("report-link")).toBeVisible();
});

test("stale data shows the banner and keeps the comparison", async ({ page }) => {
  await page.clock.setFixedTime(new Date(FETCHED + STALE_DAYS * DAY_MS));
  await runDemo(page, "en", "01");
  await expect(page.getByTestId("data-age-banner")).toHaveAttribute("data-state", "stale");
  await expect(page.getByTestId("data-age-banner")).toContainText(`${String(STALE_DAYS)} days ago`);
  await expect(page.getByTestId("savings-counter")).toBeVisible();
});

test("expired data: banner, no bars and no percentage, prices still shown", async ({ page }) => {
  await page.clock.setFixedTime(new Date(FETCHED + EXPIRED_DAYS * DAY_MS));
  await runDemo(page, "en", "01");
  await expect(page.getByTestId("data-age-banner")).toHaveAttribute("data-state", "expired");
  await expect(page.getByTestId("savings-counter")).toHaveCount(0);
  await expect(page.getByTestId("match-card")).not.toContainText("%");
  await expect(page.getByTestId("match-card")).toContainText("Rs 0.66");
});

test("My list: two medicines, one combined slip, remove, keep on phone, clear", async ({ page }) => {
  await runDemo(page, "en", "01");
  await page.getByTestId("list-add").click();
  await expect(page.getByRole("status").filter({ hasText: "Added to your list." })).toBeVisible();
  await page.getByTestId("list-add").click();
  await expect(page.getByText("This medicine is already on your list.")).toBeVisible();
  await runDemo(page, "en", "02");
  await page.getByTestId("list-add").click();
  await page.goto("/en/list");
  await expect(page.getByTestId("list-items").locator("li")).toHaveCount(2);
  await expect(page.getByTestId("slip")).toContainText("Drug code 23");
  await expect(page.getByTestId("slip")).toContainText("Drug code 417");
  await page.getByRole("button", { name: "Remove medicine 1 from the list" }).click();
  await expect(page.getByTestId("list-items").locator("li")).toHaveCount(1);
  await page.getByTestId("list-keep").check();
  expect(await page.evaluate(() => window.localStorage.getItem("dawasaathi.list.v1"))).not.toBeNull();
  await page.getByTestId("list-clear").click();
  await expect(page.getByTestId("list-empty")).toBeVisible();
  expect(await page.evaluate(() => window.localStorage.getItem("dawasaathi.list.v1"))).toBeNull();
});

test("a fetch time in the future counts as expired: no bars, no percentage", async ({ page }) => {
  await page.clock.setFixedTime(new Date(FETCHED - FUTURE_DAYS * DAY_MS));
  await runDemo(page, "en", "01");
  await expect(page.getByTestId("data-age-banner")).toHaveAttribute("data-state", "expired");
  await expect(page.getByTestId("savings-counter")).toHaveCount(0);
});
