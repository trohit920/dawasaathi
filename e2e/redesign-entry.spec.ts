/**
 * @file Redesign, ways in and help: typed entry through the same confirm gate, molecule
 * suggestions, camera-permission help, report form states (no extra fields, fallback
 * without a contact), contact, terms and accessibility pages.
 */
import { expect, test } from "@playwright/test";
import { runDemo } from "./helpers";

/** The only fields the report endpoint accepts (contract report-grievance.md). */
const REPORT_FIELDS = new Set(["resultKind", "drugCodes", "storeCode", "reason", "note", "dataVersion", "locale", "source"]);

test("home offers typing the medicine; typed entry goes through the confirm gate", async ({ page }) => {
  await page.goto("/en");
  await page.getByTestId("home-type").click();
  await page.waitForURL(/\/en\/type$/u);
  await page.getByTestId("typed-next").click();
  await expect(page.getByTestId("typed-missing")).toBeVisible();
  await page.getByLabel("Salt name").fill("Metfor");
  await page.getByTestId("t0-molecule-suggestions").getByRole("button", { name: /^Metformin$/iu }).click();
  await page.getByLabel("Strength", { exact: true }).fill("500");
  await page.getByLabel("Form").selectOption({ label: "Tablets" });
  await page.getByTestId("typed-next").click();
  await page.waitForURL(/\/en\/confirm$/u);
  await expect(page.getByTestId("demo-badge")).toHaveCount(0);
  await expect(page.locator("[data-field=molecule]").first()).toHaveText(/metformin/iu);
  await page.getByTestId("confirm-button").click();
  await page.waitForURL(/\/result/u);
  await expect(page.getByTestId("safety-line")).toBeVisible();
});

test("typing paracetamol suggests and shows paracetamol, never acetaminophen", async ({ page }) => {
  await page.goto("/en/type");
  await page.getByLabel("Salt name").fill("paracet");
  const list = page.getByTestId("t0-molecule-suggestions");
  await expect(list).toContainText(/paracetamol/iu);
  await expect(list).not.toContainText(/acetaminophen/iu);
  await list.getByRole("button").first().click();
  await expect(page.getByLabel("Salt name")).toHaveValue(/paracetamol/iu);
  await page.getByLabel("Strength", { exact: true }).fill("500");
  await page.getByLabel("Form").selectOption({ label: "Tablets" });
  await page.getByTestId("typed-next").click();
  await page.waitForURL(/\/en\/confirm$/u);
  await expect(page.locator("[data-field=molecule]").first()).toHaveText(/paracetamol/iu);
});

test("a misspelling gets 'Did you mean' suggestions, never applied for the user", async ({ page }) => {
  await page.goto("/en/type");
  await page.getByLabel("Salt name").fill("Amoxycilin");
  await expect(page.getByTestId("t0-molecule-spelling")).toContainText(/amoxycillin/iu);
  await expect(page.getByLabel("Salt name")).toHaveValue("Amoxycilin");
});

test("a kept unknown name is 'not recognised', never 'not in the list'", async ({ page }) => {
  await page.goto("/en/type");
  await page.getByLabel("Salt name").fill("Zzqxmedicine");
  await page.getByLabel("Strength", { exact: true }).fill("10");
  await page.getByLabel("Form").selectOption({ label: "Tablets" });
  await page.getByTestId("typed-next").click();
  await expect(page.getByTestId("t0-molecule-choose")).toBeVisible();
  await page.getByTestId("t0-molecule-keep").click();
  await page.getByTestId("typed-next").click();
  await page.waitForURL(/\/en\/confirm$/u);
  await page.getByTestId("confirm-button").click();
  await page.waitForURL(/\/result/u);
  await expect(page.getByTestId("typed-unrecognised")).toContainText("We could not recognise 'Zzqxmedicine'.");
  await expect(page.getByTestId("not-in-catalogue")).toHaveCount(0);
  await expect(page.getByTestId("safety-line")).toBeVisible();
});

test("a no-safe-match result can go on My list, marked 'Ask your pharmacist'", async ({ page }) => {
  await runDemo(page, "en", "08");
  await page.getByTestId("list-add").click();
  await page.goto("/en/list");
  await expect(page.getByTestId("slip-ask-pharmacist")).toHaveText("Ask your pharmacist");
});

test("a camera that will not start shows permission help and a gallery picker", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: () => Promise.reject(new DOMException("denied", "NotAllowedError")) } });
  });
  await page.goto("/en/scan");
  await page.getByRole("button", { name: "I understand, continue" }).click();
  await page.getByTestId("capture-live").click();
  await expect(page.getByTestId("camera-help")).toContainText("allow the camera");
  await expect(page.getByTestId("gallery-file")).toBeAttached();
});

for (const [status, testId, text] of [[202, "report-sent", "Thank you. We received your report."], [429, "report-form", "You have sent several reports."], [503, "report-fallback", "Contact not yet configured."]] as const) {
  test(`report form: ${String(status)} reply`, async ({ page }) => {
    let body: Record<string, unknown> = {};
    await page.route("**/api/report", async (route) => {
      body = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({ status, contentType: "application/json", body: "{}" });
    });
    await runDemo(page, "en", "01");
    await page.getByTestId("report-link").click();
    await page.waitForURL(/\/en\/report\?kind=MATCH&codes=23/u);
    await page.getByLabel("The price looks wrong").check();
    await page.getByLabel("Note (optional)").fill("Kendra price was different");
    await page.getByTestId("report-send").click();
    await expect(page.getByTestId(testId)).toContainText(text);
    expect(Object.keys(body).filter((k) => !REPORT_FIELDS.has(k))).toEqual([]);
    expect(body).toMatchObject({ resultKind: "MATCH", drugCodes: [23], reason: "wrong-price", locale: "en", source: "demo" });
    await expect(page.locator("main")).not.toContainText(status === 202 ? "Kendra price was different" : "never-matches");
  });
}

test("contact page says the contact is not configured when unset", async ({ page }) => {
  await page.goto("/en/contact");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Contact and grievances");
  await expect(page.getByTestId("contact-unset")).toHaveText("Contact not yet configured.");
});

test("terms carry the sign-off marker and the safety line; accessibility names its target", async ({ page }) => {
  await page.goto("/en/terms");
  await expect(page.getByTestId("status-marker")).toHaveText("PENDING OWNER SIGN-OFF");
  await expect(page.locator("main")).toContainText("Confirm with your doctor or pharmacist before switching.");
  await page.goto("/en/accessibility");
  await expect(page.locator("main")).toContainText("WCAG 2.1 AA");
  await expect(page.locator("footer").getByRole("link", { name: "Terms of use" })).toBeVisible();
});
