/**
 * @file "What you confirm is exactly what is matched": a product-level release becomes
 * a visible, editable release on each component; editing "eq. to" changes the outcome;
 * inconsistent salt and eq.-to values block confirmation; the saving uses only the price
 * confirmed on S4.
 */
import { expect, type Page, test } from "@playwright/test";
import type { StripExtraction } from "../lib/match/extraction-types";

const METFORMIN: StripExtraction = {
  is_medicine_pack: true, composition_printed: true, brand_name: null, dosage_form_as_printed: "Tablets", release_as_printed: "Prolonged release",
  components: [{ name_as_printed: "Metformin Hydrochloride 500 mg", molecule: "Metformin", salt_form: "Hydrochloride", strength_value: "500", strength_unit: "mg", per_volume_value: null, per_volume_unit: null, eq_to: null, release_as_printed: null }],
  pack_count: null, pack_volume_ml: null, printed_mrp_inr: null, mrp_applies_to: "unknown", unreadable_fields: [],
};

/** Scan a photo with /api/scan answering this extraction (the real scan-to-confirm path). */
async function seed(page: Page, extraction: StripExtraction): Promise<void> {
  await page.route("**/api/scan", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "ok", extraction, hints: [] }) }));
  await page.goto("/en/scan");
  await page.getByRole("button", { name: "I understand, continue" }).click();
  await page.locator("input[type=file]").setInputFiles("public/demo/strip-02.webp");
  await page.waitForURL(/\/en\/confirm/u);
}

/** Confirm and wait for any outcome card. */
async function confirmAndRead(page: Page): Promise<string> {
  await page.getByTestId("confirm-button").click();
  await page.waitForURL(/\/result/u);
  await page.locator("[data-testid=match-card],[data-testid=no-safe-match],[data-testid=invalid-input],[data-testid=cannot-verify],[data-testid=not-in-catalogue]").first().waitFor();
  return page.locator("main").innerText();
}

test("C1: the product-level release is shown and editable on the component, and decides the match", async ({ page }) => {
  await seed(page, METFORMIN);
  await expect(page.locator("[data-field=release]").first()).toHaveText("Release: Prolonged release");
  expect(await confirmAndRead(page)).toContain("Drug code 372");
  await page.goto("/en/confirm");
  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  await page.getByLabel("Release type").selectOption({ label: "Normal (not stated)" });
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.locator("[data-field=release]").first()).toHaveText("Release: Normal (not stated)");
  expect(await confirmAndRead(page)).toContain("Drug code 145");
});

test("C2: the eq.-to strength is shown as the matched strength and editing it changes the outcome", async ({ page }) => {
  await page.goto("/en/confirm?demo=07");
  await expect(page.locator("[data-field=basis]").first()).toHaveText("6.94 mg of this salt equals 5 mg of the medicine itself. We match 5 mg.");
  const before = await confirmAndRead(page);
  expect(before).toContain("Drug code 1503");
  await page.goto("/en/confirm?demo=07");
  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  await page.getByLabel("Strength", { exact: true }).fill("13.88");
  await expect(page.getByTestId("eq-unchecked")).toBeVisible();
  await page.getByLabel("Equivalent strength").fill("10");
  await expect(page.getByTestId("eq-unchecked")).toHaveCount(0);
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.locator("[data-field=basis]").first()).toContainText("We match 10 mg.");
  expect(await confirmAndRead(page)).not.toContain("Drug code 1503");
});

test("F1: demo 07 with salt 999 cannot be confirmed without the explicit check; a contradiction blocks", async ({ page }) => {
  await page.goto("/en/confirm?demo=07");
  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  await page.getByLabel("Strength", { exact: true }).fill("999");
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByTestId("eq-unchecked")).toContainText("Please check: the matched strength (Amlodipine 5 mg) and the salt strength (999 mg) do not fit together.");
  await expect(page.getByTestId("confirm-button")).toBeDisabled();
  await page.getByRole("button", { name: /^I checked the strip: it says Amlodipine 5 mg$/u }).click();
  await expect(page.getByTestId("eq-unchecked")).toHaveCount(0);
  await expect(page.getByTestId("confirm-button")).toBeEnabled();
  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  await page.getByLabel("Strength", { exact: true }).fill("4");
  await page.getByRole("button", { name: /^I checked the strip: it says Amlodipine 5 mg$/u }).click();
  await expect(page.getByTestId("eq-inconsistent")).toContainText("cannot be larger");
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByTestId("confirm-button")).toBeDisabled();
});

test("M1: the strip price is on S4 and the saving uses only the confirmed price", async ({ page }) => {
  await page.goto("/en/confirm?demo=02");
  await expect(page.getByLabel("Printed MRP (₹)")).toHaveValue("142.50");
  await expect(page.getByLabel("Units in the pack")).toHaveValue("15");
  await confirmAndRead(page);
  await expect(page.getByTestId("savings-counter")).toBeVisible();
  await page.goto("/en/confirm?demo=02");
  await page.getByLabel("Printed MRP (₹)").fill("");
  await confirmAndRead(page);
  await expect(page.getByTestId("savings-counter")).toHaveCount(0);
});

test("an unknown dosage form must be chosen before confirming", async ({ page }) => {
  await seed(page, { ...METFORMIN, release_as_printed: null, dosage_form_as_printed: "Mystery form" });
  await expect(page.getByTestId("confirm-blocked")).toHaveText("Choose the form");
  await expect(page.getByTestId("confirm-button")).toBeDisabled();
  await page.getByLabel("Form").selectOption({ label: "Tablets" });
  await expect(page.getByTestId("confirm-button")).toBeEnabled();
});

test("R6-m4: a tampered session shows 'could not load your strip' and a restart button", async ({ page }) => {
  await page.goto("/en");
  await page.evaluate(() => { sessionStorage.setItem("dawasaathi.flow.v2", JSON.stringify({ stage: "confirmed", source: { kind: "scan" }, reading: { components: "x" } })); });
  await page.goto("/en/result");
  await expect(page.getByTestId("flow-corrupt")).toContainText("This page could not load your strip. Please start again.");
  await expect(page.getByTestId("match-card")).toHaveCount(0);
  await page.getByRole("button", { name: "Start again" }).click();
  await page.waitForURL(/\/en$/u);
});

test("R6-m2/m3: Hindi form labels are localised; tablets have no pack volume field", async ({ page }) => {
  await page.goto("/hi/confirm?demo=02");
  await expect(page.locator("#dosage option:checked")).toHaveText("गोली (Tablets)");
  await expect(page.locator("#price-volume")).toHaveCount(0);
  await page.evaluate(() => { sessionStorage.clear(); });
  await page.goto("/en/confirm?demo=06");
  await expect(page.locator("#price-volume")).toHaveCount(1);
});

test("F1: calcium gluconate eq. to elemental calcium confirms with no flag", async ({ page }) => {
  await seed(page, { ...METFORMIN, release_as_printed: null, components: [{ name_as_printed: "Calcium Gluconate 1000 mg eq. to elemental calcium 93 mg", molecule: "Calcium", salt_form: "Gluconate", strength_value: "1000", strength_unit: "mg", per_volume_value: null, per_volume_unit: null, eq_to: { molecule: "Elemental Calcium", strength_value: "93", strength_unit: "mg" }, release_as_printed: null }] });
  await expect(page.getByTestId("eq-unchecked")).toHaveCount(0);
  await expect(page.getByTestId("confirm-button")).toBeEnabled();
});
