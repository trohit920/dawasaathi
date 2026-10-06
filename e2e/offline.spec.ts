/**
 * @file Offline: after one online visit, the demo gallery and a demo result still work.
 */
import { expect, test } from "@playwright/test";

test("demo gallery and a demo result render offline after one visit", async ({ page, context }) => {
  await page.goto("/en/demo");
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await page.goto("/en/confirm?demo=02");
  await page.getByTestId("confirm-button").click();
  await page.getByTestId("match-card").waitFor();
  await page.goto("/en/demo");
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Demo strips" })).toBeVisible();
  await page.goto("/en/confirm?demo=02");
  await page.getByTestId("confirm-button").click();
  await expect(page.getByTestId("match-card")).toContainText("Telmisartan");
  await context.setOffline(false);
});
