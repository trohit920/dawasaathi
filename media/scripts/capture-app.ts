/**
 * @file Captures the real app (next start on localhost) for the films: demo-flow screens
 * at 390 px, device pixel ratio 3, in English and Hindi, plus the savings counter as a
 * frame sequence driven by Playwright's fake clock (deterministic, 30 fps), and the tour
 * screens (typed entry, My list, Kendra area with a stock line, report form). The server
 * must run with LOCAL_DEMO=1 on localhost so stock reports work without Upstash; the one
 * stock report shown is the one this script sends (it is the only report, and it is a
 * demo report from a synthetic strip).
 */
import { copyFileSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { type Browser, chromium, type Page } from "@playwright/test";
import { DawaSaathiError } from "../../lib/errors";
import { createLogger } from "../../lib/observe/logger";

const FRAME_DIGITS = 3;
const MS_PER_S = 1000;
/** Capture twice the tail so the roll start can be trimmed. */
const TAIL_MARGIN = 2;

const BASE = process.env.APP_URL ?? "http://localhost:3500";
/** Output dir; MEDIA_CAPTURE_OUT lets a dry run write elsewhere. */
const OUT = process.env.MEDIA_CAPTURE_OUT ?? join(import.meta.dirname, "..", "public", "app");
const VIEWPORT = { width: 390, height: 844 };
const DPR = 3;
const FPS = 30;
const COUNTER_MS = 1100;
const COUNTER_TAIL_FRAMES = 6;
const POLL_MS = 100;
const MAX_POLLS = 100;
/** Demo strip images used in the films (synthetic, badged on screen). */
const DEMO_STRIPS = ["02", "08"] as const;
const logger = createLogger({ component: "capture-app" });

/** The app did not show what the capture expects. */
class CaptureError extends DawaSaathiError {
  /** Wrap the reason. */
  public constructor(message: string) {
    super("MEDIA_CAPTURE_FAILED", message);
  }
}

/** New page with the phone viewport. */
async function phone(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: DPR, reducedMotion: "no-preference" });
  return context.newPage();
}

/** Screenshot the viewport to public/app/<name>.png (scrolled to the top unless asked). */
async function shot(page: Page, name: string, keepScroll = false): Promise<void> {
  await page.evaluate(async (keep) => { await document.fonts.ready; if (!keep) window.scrollTo(0, 0); }, keepScroll);
  await page.screenshot({ path: join(OUT, `${name}.png`), animations: "disabled" });
}

/** Open a demo strip on the confirm screen. */
async function openDemo(page: Page, locale: string, id: string): Promise<void> {
  await page.goto(`${BASE}/${locale}/demo`);
  await page.locator("article", { hasText: `DEMO STRIP ${id}` }).getByRole("button").click();
  await page.waitForURL(new RegExp(`/${locale}/confirm`, "u"));
  await page.getByTestId("confirm-button").waitFor();
}

/** Confirm and wait for the outcome card. */
async function confirmTo(page: Page, card: string): Promise<void> {
  await page.getByTestId("confirm-button").click();
  await page.waitForURL(/\/result/u);
  await page.getByTestId(card).waitFor();
  await page.waitForTimeout(COUNTER_MS + POLL_MS);
}

/** Flow screens for one locale. */
async function flow(browser: Browser, locale: string): Promise<void> {
  const page = await phone(browser);
  await page.goto(`${BASE}/${locale}/demo`);
  await shot(page, `${locale}-demo`);
  await openDemo(page, locale, "02");
  await shot(page, `${locale}-confirm-02`);
  await confirmTo(page, "match-card");
  await shot(page, `${locale}-result-02`);
  await page.locator("[data-testid=safety-line]").scrollIntoViewIfNeeded();
  await shot(page, `${locale}-result-02-safety`, true);
  await page.goto(`${BASE}/${locale}/slip`);
  await page.getByTestId("slip").getByText(/417/u).first().waitFor();
  await page.locator("[data-testid=slip] ~ div button").first().waitFor();
  await shot(page, `${locale}-slip-02`);
  await openDemo(page, locale, "08");
  await shot(page, `${locale}-confirm-08`);
  await confirmTo(page, "no-safe-match");
  await shot(page, `${locale}-result-08`);
  await page.goto(`${BASE}/${locale}/kendras`);
  await page.locator("#pin").fill("110001");
  await page.locator("form button[type=submit]").click();
  await page.locator("ol li").first().waitFor();
  await shot(page, `${locale}-kendras`);
  await page.goto(`${BASE}/${locale}/scan`);
  await shot(page, `${locale}-scan-consent`);
  await page.context().close();
}

/** Demo 01 matches drug code 23 (Paracetamol 500 mg). */
const DEMO_FOR_STOCK = "01";
/** The owner's PIN example: Cholthra, Sarkaghat, Mandi. */
const TOUR_PIN = "175037";
/** Space left above a scrolled-to element (CSS px). */
const SCROLL_MARGIN_PX = 16;

/** From demo 01's result to the Kendras for the tour PIN (drug code known, so stock lines show). */
async function kendrasFromResult(page: Page): Promise<void> {
  await openDemo(page, "en", DEMO_FOR_STOCK);
  await confirmTo(page, "match-card");
  await page.getByTestId("action-kendras").click();
  await page.waitForURL(/\/en\/kendras\?drug=/u);
  await page.locator("#pin").fill(TOUR_PIN);
  await page.locator("form button[type=submit]").click();
  await page.locator("ol li").first().waitFor();
  await page.getByTestId("kendra-area").waitFor();
}

/** Scroll so an element sits near the top of the viewport (for below-the-fold content). */
async function scrollToTop(page: Page, testId: string): Promise<void> {
  await page.getByTestId(testId).first().evaluate((el, margin) => { window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - margin); }, SCROLL_MARGIN_PX);
}

/** Tour screens (English UI). */
async function tour(browser: Browser): Promise<void> {
  const page = await phone(browser);
  await page.goto(`${BASE}/en/type`);
  await page.getByLabel("Salt name").fill("Metfor");
  await page.getByTestId("t0-molecule-suggestions").waitFor();
  await shot(page, "en-type");
  await openDemo(page, "en", DEMO_FOR_STOCK);
  await confirmTo(page, "match-card");
  await page.getByTestId("list-add").click();
  await openDemo(page, "en", "02");
  await confirmTo(page, "match-card");
  await page.getByTestId("list-add").click();
  await page.goto(`${BASE}/en/list`);
  await page.getByTestId("list-items").waitFor();
  await shot(page, "en-list");
  await kendrasFromResult(page);
  await scrollToTop(page, "kendra-area");
  await shot(page, "en-kendras-area", true);
  // The stock prompt appears after the user opens directions to a Kendra ("After your visit").
  const [popup] = await Promise.all([page.context().waitForEvent("page"), page.locator("ol li").first().getByRole("link", { name: "Directions" }).click()]);
  await popup.close();
  await page.locator("ol li").first().getByRole("button", { name: "They had it" }).click();
  await page.locator("ol li").first().getByTestId("stock-reply").waitFor();
  await page.context().close();
  const fresh = await phone(browser);
  await kendrasFromResult(fresh);
  await fresh.locator("ol li").first().getByTestId("stock-line").waitFor();
  await fresh.locator("ol li").first().evaluate((el, margin) => { window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - margin); }, SCROLL_MARGIN_PX);
  await shot(fresh, "en-kendras-stock", true);
  await fresh.goto(`${BASE}/en/report?kind=MATCH&codes=23`);
  await fresh.getByTestId("report-form").waitFor();
  await fresh.getByRole("radio").first().check();
  await shot(fresh, "en-report");
  await fresh.context().close();
}

/**
 * Keep frames from the start of the roll to the end; returns the count. The redesigned
 * counter rolls the price down from the branded price to the generic one, so the roll
 * starts at the first frame showing the highest value.
 */
function keepRoll(values: readonly number[], from: string, to: string): number {
  const valid = values.filter((v) => Number.isFinite(v));
  if (valid.length === 0) throw new CaptureError("savings counter value not readable");
  const start = values.indexOf(Math.max(...valid));
  mkdirSync(to, { recursive: true });
  const kept = values.slice(start);
  kept.forEach((_v, i) => { renameSync(join(from, `${String(start + i).padStart(FRAME_DIGITS, "0")}.png`), join(to, `${String(i).padStart(FRAME_DIGITS, "0")}.png`)); });
  logger.info({ firstValue: kept[0], lastValue: kept.at(-1), frames: kept.length }, "counter roll kept");
  return kept.length;
}

/** The counter roll on the demo 02 result, one PNG per frame. */
async function counterFrames(browser: Browser): Promise<number> {
  const page = await phone(browser);
  await openDemo(page, "en", "02");
  await confirmTo(page, "match-card");
  await page.clock.install();
  await page.reload();
  for (let i = 0; i < MAX_POLLS && !(await page.getByTestId("savings-counter").isVisible()); i += 1) {
    await page.clock.runFor(1);
    await page.waitForTimeout(POLL_MS);
  }
  const total = Math.ceil((COUNTER_MS / MS_PER_S) * FPS) + COUNTER_TAIL_FRAMES * TAIL_MARGIN;
  const values: number[] = [];
  const dir = join(OUT, "counter-raw");
  mkdirSync(dir, { recursive: true });
  for (let f = 0; f < total; f += 1) {
    await page.evaluate(() => { window.scrollTo(0, 0); });
    values.push(Number.parseFloat(((await page.getByTestId("savings-price").textContent()) ?? "").replace(/[^\d.]/gu, "")));
    await page.screenshot({ path: join(dir, `${String(f).padStart(FRAME_DIGITS, "0")}.png`) });
    await page.clock.runFor(MS_PER_S / FPS);
  }
  const frames = keepRoll(values, dir, join(OUT, "counter"));
  rmSync(dir, { recursive: true, force: true });  await page.context().close();
  return frames;
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const id of DEMO_STRIPS) copyFileSync(join(import.meta.dirname, "..", "..", "public", "demo", `strip-${id}.webp`), join(OUT, `strip-${id}.webp`));
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const locale of ["en", "hi"]) await flow(browser, locale);
  await tour(browser);
  const frames = await counterFrames(browser);
  logger.info({ out: OUT, counterFrames: frames }, "app captured");
} finally {
  await browser.close();
}
