/**
 * @file Renders the filled graphics with Chrome: carousel.pdf (eight 1080x1350 px
 * pages from graphics/carousel/slide-N.html), og-1200x630.png and scorecard-1200x1350.png.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { createLogger } from "../../lib/observe/logger";

/** Still graphics and their pixel sizes. */
const OG = { name: "og", width: 1200, height: 630 } as const;
const SCORECARD = { name: "scorecard", width: 1200, height: 1350 } as const;

const GRAPHICS = join(import.meta.dirname, "..", "graphics");
const OUT = join(import.meta.dirname, "..", "out");
const SLIDES = 8;
const logger = createLogger({ component: "render-graphics" });

/** One HTML document holding every slide section, one per PDF page. */
function carouselHtml(): string {
  const sections = Array.from({ length: SLIDES }, (_v, i) => readFileSync(join(GRAPHICS, "carousel", `slide-${String(i + 1)}.html`), "utf8"));
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><link rel="stylesheet" href="style.css"></head><body>${sections.join("\n")}</body></html>`;
}

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
  const combined = join(GRAPHICS, "carousel.html");
  writeFileSync(combined, carouselHtml());
  await page.goto(`file://${combined}`);
  await page.evaluate(async () => { await document.fonts.ready; });
  await page.pdf({ path: join(OUT, "carousel.pdf"), width: "1080px", height: "1350px", printBackground: true, margin: { top: "0", right: "0", bottom: "0", left: "0" } });
  for (const { name, width, height } of [OG, SCORECARD]) {
    await page.setViewportSize({ width, height });
    await page.goto(`file://${join(GRAPHICS, `${name}.html`)}`);
    await page.evaluate(async () => { await document.fonts.ready; });
    await page.screenshot({ path: join(OUT, `${name}-${String(width)}x${String(height)}.png`) });
  }
  logger.info({ out: OUT }, "graphics rendered");
} finally {
  await browser.close();
}
