/**
 * @file Zero CSP violations on every screen, including the demo flow, the result,
 * the Kendra search, the slip and the scan page (worker and service worker included).
 */
import { expect, type Page, test } from "@playwright/test";
import { runDemo } from "./helpers";

/** Collect CSP violation reports and console messages for a page. */
function watch(page: Page): string[] {
  const problems: string[] = [];
  page.on("console", (msg) => {
    if (/Content Security Policy|Refused to/iu.test(msg.text())) problems.push(msg.text());
  });
  void page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      (window as unknown as { __csp: string[] }).__csp = [...((window as unknown as { __csp?: string[] }).__csp ?? []), `${e.violatedDirective} ${e.blockedURI}`];
    });
  });
  return problems;
}

/** Violations recorded in the page. */
async function recorded(page: Page): Promise<string[]> {
  return page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? []);
}

for (const path of ["/", "/en", "/hi", "/en/scan", "/en/confirm?demo=07", "/en/demo", "/en/kendras", "/en/slip", "/en/evals", "/en/about", "/xx/nope"]) {
  test(`no CSP violations: ${path}`, async ({ page }) => {
    const console = watch(page);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect([...console, ...(await recorded(page))]).toEqual([]);
  });
}

test("no CSP violations through demo flow, Kendra search and slip", async ({ page }) => {
  const console = watch(page);
  await runDemo(page, "en", "02");
  await page.getByTestId("match-card").waitFor();
  expect(await recorded(page)).toEqual([]);
  await page.goto("/en/kendras");
  await page.getByLabel("PIN code").fill("110001");
  await page.getByRole("button", { name: "Search" }).click();
  await page.locator("ol li").first().waitFor();
  expect(await recorded(page)).toEqual([]);
  await page.goto("/en/slip");
  await page.getByTestId("slip").waitFor();
  expect([...console, ...(await recorded(page))]).toEqual([]);
});
