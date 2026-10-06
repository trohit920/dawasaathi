/**
 * @file Stock availability UI (contract stock-availability.md section 4): stock lines on
 * Kendra rows opened from an exact match (labels only, order unchanged), the "did this
 * Kendra have it" prompt with its replies, the user-report disclaimer, and the post-visit
 * prompt on the slip. The stock API is stubbed with contract-shaped replies.
 */
import { expect, type Page, test } from "@playwright/test";
import { runDemo } from "./helpers";

// Stubs must see every request, so the service worker (which would serve some itself) is off here.
test.use({ serviceWorkers: "block" });

/** Demo 01 matches drug code 23. */
const DRUG = 23;
const FOUND_COUNT = 3;

/** Stub GET /api/stock: the first listed store has user reports, the rest none. */
async function stubStock(page: Page): Promise<void> {
  await page.route(/\/api\/stock\?/u, async (route) => {
    const stores = (new URL(route.request().url()).searchParams.get("store") ?? "").split(",");
    const body = stores.map((storeCode, i) => ({ storeCode, drugCode: DRUG, official: null, community: i === 0 ? { foundCount7d: FOUND_COUNT, notFoundCount7d: 0, lastFoundUtc: new Date().toISOString(), lastNotFoundUtc: null } : null }));
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
}

/** Tap "Directions" on the first row and close the maps tab it opens. */
async function openDirections(page: Page, context = page.context()): Promise<void> {
  const popup = context.waitForEvent("page");
  await page.locator("ol li").first().getByRole("link", { name: "Directions" }).click();
  await (await popup).close();
}

/** From demo 01's result to the Kendras for PIN 110001. */
async function kendrasFromResult(page: Page): Promise<void> {
  await runDemo(page, "en", "01");
  await page.getByTestId("match-card").waitFor();
  await page.getByTestId("action-kendras").click();
  await page.waitForURL(/\/en\/kendras\?drug=23&name=/u);
  await page.getByLabel("PIN code").fill("110001");
  await page.getByRole("button", { name: "Search" }).click();
  await page.locator("ol li").first().waitFor();
}

test("Kendras from a result: stock labels without reordering, and the report prompt", async ({ page }) => {
  await page.goto("/en/kendras");
  await page.getByLabel("PIN code").fill("110001");
  await page.getByRole("button", { name: "Search" }).click();
  await page.locator("ol li").first().waitFor();
  const order = (): Promise<(string | null)[]> => page.getByTestId("kendra-code").evaluateAll((els) => els.map((el) => el.getAttribute("data-code")));
  const plainOrder = await order();
  await expect(page.getByTestId("stock-line")).toHaveCount(0);
  await stubStock(page);
  let posted: Record<string, unknown> = {};
  await page.route("**/api/stock-report", async (route) => { posted = route.request().postDataJSON() as Record<string, unknown>; await route.fulfill({ status: 202, contentType: "application/json", body: "{}" }); });
  await kendrasFromResult(page);
  const first = page.locator("ol li").first();
  await expect(first.getByTestId("stock-line")).toContainText(`${String(FOUND_COUNT)} people found it here in the last 7 days (user reports, not verified)`);
  await expect(page.locator("ol li").nth(1).getByTestId("stock-line")).toHaveText("Stock not guaranteed. Check before you travel.");
  expect(await order()).toEqual(plainOrder);
  await expect(first.getByTestId("stock-prompt")).toHaveCount(0);
  await openDirections(page);
  await expect(first.getByTestId("stock-prompt")).toContainText("After your visit: did this Kendra have Paracetamol Tablets IP 500 mg?");
  await expect(first.getByTestId("stock-prompt")).toContainText("These reports come from users and are not verified.");
  await expect(page.getByRole("link", { name: "Call this Kendra" })).toHaveCount(0);
  await first.getByRole("button", { name: "They had it" }).click();
  await expect(first.getByTestId("stock-reply")).toHaveText("Thank you. This helps others.");
  expect(Object.keys(posted).sort()).toEqual(["dataVersion", "drugCode", "found", "locale", "storeCode"]);
  expect(posted).toMatchObject({ drugCode: DRUG, found: true, locale: "en" });
});

for (const [status, text] of [[409, "You already reported this today."], [429, "You have sent several reports. Please try again later."], [503, "Reports cannot be saved right now. Please try again later."]] as const) {
  test(`stock report reply ${String(status)} is said in plain words`, async ({ page }) => {
    await stubStock(page);
    await page.route("**/api/stock-report", (route) => route.fulfill({ status, contentType: "application/json", body: "{}" }));
    await kendrasFromResult(page);
    await openDirections(page);
    await page.locator("ol li").first().getByRole("button", { name: "They did not" }).click();
    await expect(page.locator("ol li").first().getByTestId("stock-reply")).toHaveText(text);
  });
}

test("after asking directions, the slip asks whether the Kendra had it", async ({ page, context }) => {
  await stubStock(page);
  await kendrasFromResult(page);
  await openDirections(page, context);
  await page.goto("/en/slip");
  await expect(page.getByTestId("stock-prompt")).toContainText("After your visit: did this Kendra have Paracetamol Tablets IP 500 mg?");
});
