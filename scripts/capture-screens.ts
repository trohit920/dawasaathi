/**
 * @file Captures QA screenshots (390 and 1440 px, full page) of every screen and the
 * required states into .dev/screens/WP4 using the system Chrome against a running
 * server (default TEST_BASE_URL, port 3300). Also asserts no horizontal scroll at 390.
 */
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";
import { createLogger } from "../lib/observe/logger";
import { TEST_BASE_URL } from "./test-server";
import { assertBuiltCssFresh } from "./build-css-guard";

/** Lazy-content warm-up: scroll step (px) and pause (ms). */

// Refuse to measure or screenshot a build with stale CSS (local builds only).
if (process.env.SCREENS_BASE_URL === undefined) assertBuiltCssFresh();
const SCROLL_STEP_PX = 600;
const SCROLL_PAUSE_MS = 60;

const BASE = process.env.SCREENS_BASE_URL ?? TEST_BASE_URL;
const OUT = process.env.SCREENS_OUT ?? ".dev/screens/WP4";
/** Phone and desktop viewport widths (px). */
const PHONE_WIDTH = 390;
const DESKTOP_WIDTH = 1440;
const WIDTHS = [PHONE_WIDTH, DESKTOP_WIDTH] as const;
const HEIGHT = 900;
const SETTLE_MS = 1600;
const logger = createLogger({ component: "capture-screens" });

/** A screenshot job: name, path, and optional setup steps on the page. */
interface Shot { readonly name: string; readonly path: string; readonly steps?: (page: Page) => Promise<void> }

/** Open a demo strip, confirm it, and land on its result. */
function demoResult(locale: string, id: string): (page: Page) => Promise<void> {
  return async (page) => {
    await page.goto(`${BASE}/${locale}/confirm?demo=${id}`);
    await page.getByTestId("confirm-button").click();
    await page.waitForURL(/\/result/u);
    await page.locator("[data-testid=match-card], [data-testid=no-safe-match], [data-testid=not-in-catalogue], [data-testid=invalid-input]").first().waitFor();
  };
}

const SHOTS: readonly Shot[] = [
  { name: "S1-picker", path: "/" },
  { name: "S2-home-en", path: "/en" },
  { name: "S2-home-hi", path: "/hi" },
  { name: "S2-home-ta", path: "/ta" },
  { name: "S3-scan-consent", path: "/en/scan" },
  { name: "S3-scan-unavailable", path: "/en/scan", steps: async (page) => { await page.getByRole("button", { name: /understand/u }).click(); await page.locator("input[type=file]").setInputFiles("public/demo/strip-01.webp"); await page.getByTestId("scan-error").waitFor(); } },
  { name: "S4-confirm", path: "/en/confirm?demo=07" },
  { name: "S4-confirm-edit", path: "/en/confirm?demo=07", steps: async (page) => { await page.getByRole("button", { name: "Edit", exact: true }).first().click(); await page.getByTestId("editor-0").waitFor(); } },
  { name: "S5-result-match", path: "/en/demo", steps: demoResult("en", "01") },
  { name: "S5-result-nosafematch", path: "/en/demo", steps: demoResult("en", "08") },
  { name: "S5-result-notincatalogue", path: "/en/demo", steps: demoResult("en", "09") },
  { name: "S5-result-cannotverify", path: "/en/confirm?demo=09", steps: async (page) => { await page.getByRole("button", { name: "Edit", exact: true }).first().click(); await page.getByLabel("Salt name").fill("Natamycin"); await page.getByLabel("Strength", { exact: true }).fill("5"); await page.getByLabel("Unit", { exact: true }).selectOption("% w/v"); await page.getByRole("button", { name: "Done" }).click(); await page.getByLabel("Form").selectOption({ label: "Eye drops" }); await page.getByTestId("confirm-button").click(); await page.getByTestId("cannot-verify").waitFor(); } },
  { name: "S5-result-match-hi", path: "/hi/demo", steps: demoResult("hi", "02") },
  { name: "S5-result-match-ta", path: "/ta/demo", steps: demoResult("ta", "02") },
  { name: "S6-kendras", path: "/en/kendras", steps: async (page) => { await page.getByLabel("PIN code").fill("110001"); await page.getByRole("button", { name: "Search" }).click(); await page.locator("ol li").first().waitFor(); } },
  { name: "S4-confirm-hi", path: "/hi/confirm?demo=07" },
  { name: "S4-confirm-ta", path: "/ta/confirm?demo=07" },
  { name: "S4-confirm-edit-hi", path: "/hi/confirm?demo=07", steps: async (page) => { await page.getByRole("button", { name: "बदलें", exact: true }).first().click(); await page.getByTestId("editor-0").waitFor(); } },
  { name: "S4-confirm-edit-ta", path: "/ta/confirm?demo=07", steps: async (page) => { await page.getByRole("button", { name: "மாற்று", exact: true }).first().click(); await page.getByTestId("editor-0").waitFor(); } },
  { name: "S4-confirm-check", path: "/en/confirm?demo=07", steps: async (page) => { await page.getByRole("button", { name: "Edit", exact: true }).first().click(); await page.getByLabel("Strength", { exact: true }).fill("999"); await page.getByRole("button", { name: "Done" }).click(); await page.getByTestId("eq-unchecked").waitFor(); } },
  { name: "S4-confirm-check-hi", path: "/hi/confirm?demo=07", steps: async (page) => { await page.getByRole("button", { name: "बदलें", exact: true }).first().click(); await page.locator("#c0-value").fill("999"); await page.getByRole("button", { name: "हो गया" }).click(); await page.getByTestId("eq-unchecked").waitFor(); } },
  { name: "S4-confirm-wrong", path: "/en/confirm?demo=07", steps: async (page) => { await page.getByRole("button", { name: "This is wrong" }).click(); await page.getByTestId("wrong-advice").waitFor(); } },
  { name: "S6-kendras-unverified", path: "/en/kendras", steps: async (page) => { await page.getByLabel("PIN code").fill("413102"); await page.getByRole("button", { name: "Search" }).click(); await page.getByTestId("unverified-kendras").waitFor(); } },
  { name: "S11-unknown-locale", path: "/xx" },
  { name: "S7-slip", path: "/en/demo", steps: async (page) => { await demoResult("en", "02")(page); await page.goto(`${BASE}/en/slip`); await page.getByTestId("slip").waitFor(); } },
  { name: "S8-demo", path: "/en/demo" },
  { name: "S9-evals", path: "/en/evals" },
  { name: "S10-about", path: "/en/about" },
  { name: "S11-notfound", path: "/en/does-not-exist" },
  ...["bn", "te", "mr", "kn", "ml", "gu"].map((l) => ({ name: `S2-home-${l}`, path: `/${l}` })),
];

/** Take one shot at one width; returns the horizontal overflow in px. */
async function capture(page: Page, shot: Shot, width: number): Promise<number> {
  await page.setViewportSize({ width, height: HEIGHT });
  await page.goto(`${BASE}${shot.path}`);
  if (shot.steps !== undefined) await shot.steps(page);
  await page.evaluate(async ({ step, pause }) => {
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, pause));
    }
    window.scrollTo(0, 0);
  }, { step: SCROLL_STEP_PX, pause: SCROLL_PAUSE_MS });
  await page.waitForTimeout(SETTLE_MS);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await page.screenshot({ path: `${OUT}/${shot.name}-${String(width)}.png`, fullPage: true });
  return overflow;
}

/** Capture every shot at every width. */
async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome" });
  const problems: string[] = [];
  const only = process.env.SCREENS_ONLY;
  for (const shot of SHOTS.filter((s) => only === undefined || s.name.startsWith(only))) {
    for (const width of WIDTHS) {
      const context = await browser.newContext({ deviceScaleFactor: 1, reducedMotion: "reduce" });
      const page = await context.newPage();
      try {
        const overflow = await capture(page, shot, width);
        if (overflow > 0) problems.push(`${shot.name}@${String(width)} overflows by ${String(overflow)} px`);
      } catch (error) {
        problems.push(`${shot.name}@${String(width)} failed: ${error instanceof Error ? error.message.split("\n")[0] ?? "" : "unknown"}`);
      }
      await context.close();
    }
  }
  await browser.close();
  logger.info({ shots: SHOTS.length * WIDTHS.length, problems }, "screens captured");
}

await main();
