/**
 * @file Renders the 12 demo strips to public/demo/strip-NN.webp (1200 x 800) with
 * the system Chrome (Playwright, no browser download) and sharp. Pure SVG from
 * lib/demo/strip-svg.ts; zero API calls.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { DEMO_GALLERY } from "../lib/demo/gallery";
import { STRIP_HEIGHT, STRIP_WIDTH, stripSvg } from "../lib/demo/strip-svg";
import { createLogger } from "../lib/observe/logger";

const OUT = "public/demo";
const WEBP_QUALITY = 82;
const logger = createLogger({ component: "render-demo" });

/** Render every strip. */
async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: STRIP_WIDTH, height: STRIP_HEIGHT }, deviceScaleFactor: 1 });
  for (const spec of DEMO_GALLERY) {
    await page.setContent(`<!doctype html><html><body style="margin:0">${stripSvg(spec)}</body></html>`);
    const png = await page.screenshot({ type: "png", clip: { x: 0, y: 0, width: STRIP_WIDTH, height: STRIP_HEIGHT } });
    await sharp(png).webp({ quality: WEBP_QUALITY }).toFile(join(OUT, `strip-${spec.id}.webp`));
  }
  await browser.close();
  logger.info({ count: DEMO_GALLERY.length, out: OUT }, "demo strips rendered");
}

await main();
