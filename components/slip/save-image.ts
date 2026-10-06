/**
 * @file Save the slip as a PNG made on the phone (browser canvas; nothing is uploaded).
 * Text is drawn with the page's own fonts, so Indic scripts shape as on screen.
 */
import { wrapText } from "./slip-model";

/** Image width in CSS pixels and the device scale used for sharpness. */
const WIDTH = 720;
const SCALE = 2;
const PADDING = 40;
/** Padding appears on both sides. */
const SIDES = 2;
const LINE_HEIGHT = 1.5;
/** Font sizes (px) for headline lines and body lines. */
const BIG = 30;
const BODY = 24;

/** One line of the image and its size. */
export interface ImageLine { readonly text: string; readonly big: boolean }

/** Raised when the browser cannot draw or export the image. */
export class SlipImageError extends Error {
  /** Machine-readable code. */
  readonly code = "SLIP_IMAGE_FAILED";
}

/** CSS font for a line. */
function font(big: boolean): string {
  return `${big ? "800" : "400"} ${String(big ? BIG : BODY)}px ${getComputedStyle(document.body).fontFamily}`;
}

/** Draw the lines on a canvas and return it as a PNG blob. */
export async function slipPng(lines: readonly ImageLine[]): Promise<Blob> {
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (ctx === null) throw new SlipImageError("canvas is unavailable");
  const wrapped = lines.flatMap((l) => { ctx.font = font(l.big); return wrapText(l.text, WIDTH - SIDES * PADDING, (s) => ctx.measureText(s).width).map((text) => ({ text, big: l.big })); });
  const height = PADDING * SIDES + wrapped.reduce((h, l) => h + (l.big ? BIG : BODY) * LINE_HEIGHT, 0);
  canvas.width = WIDTH * SCALE;
  canvas.height = Math.ceil(height * SCALE);
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, WIDTH, height);
  ctx.fillStyle = "#000000";
  ctx.textBaseline = "top";
  let y = PADDING;
  for (const line of wrapped) {
    ctx.font = font(line.big);
    ctx.fillText(line.text, PADDING, y);
    y += (line.big ? BIG : BODY) * LINE_HEIGHT;
  }
  return new Promise((resolve, reject) => { canvas.toBlob((blob) => { if (blob === null) reject(new SlipImageError("export failed")); else resolve(blob); }, "image/png"); });
}

/** Offer a blob to the user as a download. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
