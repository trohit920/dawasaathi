/**
 * @file Accessibility: axe finds no serious or critical violations on every screen,
 * and every interactive control is at least 48 px tall.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = ["/", "/en", "/hi", "/en/scan", "/en/confirm?demo=07", "/en/demo", "/en/kendras", "/en/slip", "/en/evals", "/en/about", "/ta/demo"];
const MIN_TAP_PX = 48;

for (const path of PAGES) {
  test(`axe and tap targets: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`);
    expect(serious).toEqual([]);
    const small = await page.locator("main button, main a.tap, header a, main input:not([type=file]), main select").evaluateAll((els, min) =>
      els.filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height < min; }).map((el) => `${el.tagName} ${el.textContent.trim().slice(0, 30)}`), MIN_TAP_PX);
    expect(small).toEqual([]);
  });
}

test("result page passes axe after a demo flow", async ({ page }) => {
  await page.goto("/en/confirm?demo=01");
  await page.getByTestId("confirm-button").click();
  await page.getByTestId("match-card").waitFor();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
});
