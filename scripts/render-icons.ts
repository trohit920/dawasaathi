/**
 * @file Draws the app icons by code (a green tablet capsule on white, no logos) and
 * writes public/icons/icon-192.png, icon-512.png and a maskable 512 variant via sharp.
 */
import { mkdirSync } from "node:fs";
import sharp from "sharp";
import { createLogger } from "../lib/observe/logger";

const OUT = "public/icons";
const SIZES = [192, 512] as const;
/** Favicon size; Chrome accepts PNG data in favicon.ico. */
const FAVICON_SIZE = 48;
const BRAND = "#0b6e4f";
const SAFFRON = "#f2a93b";
const logger = createLogger({ component: "render-icons" });

/** Icon SVG; maskable icons keep the art inside the central safe zone. */
function iconSvg(size: number, maskable: boolean): string {
  const pad = maskable ? size * 0.22 : size * 0.12;
  const w = size - pad * 2;
  const h = w * 0.46;
  const y = (size - h) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${String(size)}" height="${String(size)}" viewBox="0 0 ${String(size)} ${String(size)}">
<rect width="${String(size)}" height="${String(size)}" rx="${String(maskable ? 0 : size * 0.18)}" fill="#ffffff"/>
<g transform="rotate(-35 ${String(size / 2)} ${String(size / 2)})">
<rect x="${String(pad)}" y="${String(y)}" width="${String(w)}" height="${String(h)}" rx="${String(h / 2)}" fill="${BRAND}"/>
<rect x="${String(size / 2)}" y="${String(y)}" width="${String(w / 2)}" height="${String(h)}" rx="${String(h / 2)}" fill="${SAFFRON}"/>
<rect x="${String(size / 2)}" y="${String(y)}" width="${String(h / 2)}" height="${String(h)}" fill="${SAFFRON}"/>
</g></svg>`;
}

/** Write all icon files. */
async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  for (const size of SIZES) {
    await sharp(Buffer.from(iconSvg(size, false))).png().toFile(`${OUT}/icon-${String(size)}.png`);
  }
  await sharp(Buffer.from(iconSvg(512, true))).png().toFile(`${OUT}/icon-maskable-512.png`);
  await sharp(Buffer.from(iconSvg(FAVICON_SIZE, false))).png().toFile("app/icon.png");
  await sharp(Buffer.from(iconSvg(FAVICON_SIZE, false))).png().toFile("public/favicon.ico");
  logger.info({ out: OUT }, "icons rendered");
}

await main();
