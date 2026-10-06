/**
 * @file Local lab Lighthouse run (mobile preset) against a running production server
 * (npm run build && npm run start first). Audits /en, /en/demo and a demo result; the
 * result is reached by confirming demo 01 in the same tab, with storage reset disabled
 * so the confirm-before-match gate still applies. Writes .dev/reports/lighthouse/*.json.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import lighthouse from "lighthouse";
import puppeteer, { type Page } from "puppeteer-core";
import { createLogger } from "../lib/observe/logger";
import { TEST_BASE_URL } from "./test-server";
import { assertBuiltCssFresh } from "./build-css-guard";


// Refuse to measure or screenshot a build with stale CSS (local builds only).
if (process.env.LH_BASE_URL === undefined) assertBuiltCssFresh();
const JSON_INDENT = 2;

const BASE = process.env.LH_BASE_URL ?? TEST_BASE_URL;
const CHROME = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
const OUT = ".dev/reports/lighthouse";
const CATEGORIES = ["performance", "accessibility", "best-practices", "seo"];
const PERCENT = 100;
const logger = createLogger({ component: "lighthouse" });

/** Confirm demo 01 so the result page has a confirmed reading in this tab. */
async function confirmDemo(page: Page): Promise<void> {
  await page.goto(`${BASE}/en/confirm?demo=01`, { waitUntil: "networkidle0" });
  await page.click("[data-testid=confirm-button]");
  await page.waitForSelector("[data-testid=match-card]");
}

/** Run one audit and save its report; returns category scores (0-100). */
async function audit(page: Page, name: string, url: string, keepStorage: boolean): Promise<Record<string, number>> {
  const result = await lighthouse(url, { output: "json", onlyCategories: CATEGORIES, disableStorageReset: keepStorage, logLevel: "error" }, undefined, page);
  if (result === undefined) {
    return {};
  }
  writeFileSync(`${OUT}/${name}.json`, typeof result.report === "string" ? result.report : JSON.stringify(result.lhr));
  return Object.fromEntries(Object.entries(result.lhr.categories).map(([k, c]) => [k, Math.round((c.score ?? 0) * PERCENT)]));
}

/** Run all audits. */
async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
  const scores: Record<string, Record<string, number>> = {};
  for (const [name, path] of [["home-en", "/en"], ["demo-en", "/en/demo"]] as const) {
    const page = await browser.newPage();
    scores[name] = await audit(page, name, `${BASE}${path}`, false);
    await page.close();
  }
  const page = await browser.newPage();
  await confirmDemo(page);
  scores["result-demo-01"] = await audit(page, "result-demo-01", `${BASE}/en/result?demo=01`, true);
  await browser.close();
  writeFileSync(`${OUT}/summary.json`, `${JSON.stringify({ label: "local lab run (Lighthouse mobile preset, simulated throttling)", base: BASE, scores }, null, JSON_INDENT)}\n`);
  logger.info({ scores }, "lighthouse done (local lab run)");
}

await main();
