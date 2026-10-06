/**
 * @file Redesign, Kendras: area line and precision, distance wording, store code and
 * directions, standing warnings, a failed download shown as a retryable failure (never as
 * "no Kendra found"), and an unknown PIN.
 */
import { expect, test } from "@playwright/test";

test("a PIN search shows the area, precision, distances, store codes and directions", async ({ page }) => {
  await page.goto("/en/kendras");
  await expect(page.getByTestId("stock-warning")).toHaveText("Stock not guaranteed, and a Kendra may have moved or closed. Check before you travel.");
  await expect(page.getByRole("link", { name: /official Kendra list on janaushadhi\.gov\.in/u })).toHaveAttribute("href", "https://janaushadhi.gov.in/locate-kendra");
  await page.getByLabel("PIN code").fill("110001");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByTestId("kendra-area")).toContainText("110001");
  await expect(page.getByTestId("kendra-precision")).toBeVisible();
  const first = page.locator("ol li").first();
  await expect(first.getByTestId("kendra-distance")).toContainText("from the PIN area centre (straight line)");
  await expect(first).toContainText(/Store code \S+/u);
  await expect(first.getByRole("link", { name: "Directions" })).toHaveAttribute("href", /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/u);
});

test("a failed Kendra download offers retry and never says none were found", async ({ page }) => {
  await page.goto("/en/kendras");
  await page.route("**/data/kendras/**", (route) => route.abort());
  await page.route("**/data/pins/**", (route) => route.abort());
  await page.getByLabel("PIN code").fill("110001");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByTestId("kendra-failed")).toContainText("did not load");
  await expect(page.getByTestId("kendra-empty")).toHaveCount(0);
  await page.unrouteAll();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator("ol li").first()).toBeVisible();
});

test("a PIN no source covers says so", async ({ page }) => {
  await page.goto("/en/kendras");
  await page.getByLabel("PIN code").fill("999999");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByTestId("kendra-pin-unknown")).toBeVisible();
});

test("PIN distances are marked as from the PIN area centre, with a way to exact distances", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 28.6328, longitude: 77.2197 });
  await page.goto("/en/kendras");
  await page.getByLabel("PIN code").fill("110001");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.locator("ol li").first()).toContainText("from the PIN area centre");
  await page.getByTestId("use-location-exact").click();
  await expect(page.getByTestId("kendra-precision")).toHaveAttribute("data-precision", "geolocation");
  await expect(page.locator("ol li").first()).not.toContainText("PIN area centre");
  await expect(page.getByTestId("use-location-exact")).toHaveCount(0);
});
