/**
 * @file Pure SVG builder for demo strips (1200 x 800): foil blister strip, carton,
 * syrup bottle or eye-drop bottle. Every image carries the "Illustrative demo:
 * synthetic image" badge, the fictional maker, the composition and the MRP line.
 */
import { DEMO_MAKER, type DemoSpec, demoLabel } from "./gallery";

/** Canvas size of every demo image. */
export const STRIP_WIDTH = 1200;
export const STRIP_HEIGHT = 800;

const FONT = "Noto Sans, Arial, Helvetica, sans-serif";
const INK = "#1c2126";
const BADGE_TEXT = "Illustrative demo: synthetic image";
const LINE_HEIGHT = 46;
const POCKET_COLUMNS = 5;

/** Escape text for XML. */
export function xml(text: string): string {
  return text.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;").replace(/"/gu, "&quot;");
}

/** A text element. */
function text(x: number, y: number, content: string, size: number, options: { weight?: number; fill?: string; anchor?: string } = {}): string {
  const weight = options.weight ?? 400;
  const fill = options.fill ?? INK;
  const anchor = options.anchor ?? "start";
  return `<text x="${String(x)}" y="${String(y)}" font-family="${FONT}" font-size="${String(size)}" font-weight="${String(weight)}" fill="${fill}" text-anchor="${anchor}">${xml(content)}</text>`;
}

/** Average glyph width as a fraction of font size (bold sans). */
const GLYPH_WIDTH = 0.52;
/** Units kept on the same line as their number. */
const UNIT_WORD = /^(mg|mcg|g|ml|IU|units|%.*|w\/[wv])$/u;
const NAME_SIZE = 34;

/** Greedy word wrap to a pixel width at a font size. */
export function wrap(content: string, widthPx: number, size: number): string[] {
  const maxChars = Math.max(1, Math.floor(widthPx / (size * GLYPH_WIDTH)));
  const lines: string[] = [];
  let current = "";
  const words = content.split(" ").reduce<string[]>((acc, word) => {
    const last = acc[acc.length - 1];
    return UNIT_WORD.test(word) && last !== undefined ? [...acc.slice(0, -1), `${last} ${word}`] : [...acc, word];
  }, []);
  for (const word of words) {
    const next = current === "" ? word : `${current} ${word}`;
    if (next.length > maxChars && current !== "") {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  return current === "" ? lines : [...lines, current];
}

/** The MRP line printed on the pack. */
function mrpLine(spec: DemoSpec): string {
  if (spec.mrp === null) {
    return "No MRP printed";
  }
  const unit = spec.layout === "foil" ? "strip" : "pack";
  const pack = spec.packCount === null ? `${spec.packVolumeMl ?? ""} ml` : `${unit} of ${String(spec.packCount)}`;
  return `M.R.P. Rs ${spec.mrp} per ${pack} (illustrative)`;
}

/** Composition block: heading plus each ingredient, wrapped to the panel width. */
function composition(spec: DemoSpec, x: number, y: number, widthPx: number): string {
  const lines = spec.components.flatMap((c) => wrap(c.printed, widthPx, NAME_SIZE));
  const drawn = lines.map((line, i) => text(x, y + LINE_HEIGHT * (i + 1), line, NAME_SIZE, { weight: 600 }));
  return [text(x, y, spec.heading, 26), ...drawn].join("");
}

/** Shared header: badge and pack label. */
function header(spec: DemoSpec): string {
  return [
    `<rect x="40" y="32" width="560" height="56" rx="10" fill="${INK}"/>`,
    text(64, 70, BADGE_TEXT, 28, { weight: 700, fill: "#ffffff" }),
    text(1160, 72, demoLabel(spec.id), 36, { weight: 800, fill: spec.accent, anchor: "end" }),
  ].join("");
}

/** Shared footer: maker and MRP. */
function footer(spec: DemoSpec): string {
  return [text(60, 740, `Mfd. by ${DEMO_MAKER}`, 26, { fill: "#4a5560" }), text(1140, 740, mrpLine(spec), 28, { weight: 700, anchor: "end" })].join("");
}

/** Foil blister strip with a pocket grid and printed text panel. */
function foil(spec: DemoSpec): string {
  const count = spec.packCount ?? POCKET_COLUMNS * 2;
  const columns = Math.min(POCKET_COLUMNS, Math.ceil(count / 2));
  const pockets = Array.from({ length: Math.min(count, columns * 2) }, (_, i) => {
    const cx = 120 + (i % columns) * 98;
    const cy = 250 + Math.floor(i / columns) * 190;
    return `<ellipse cx="${String(cx)}" cy="${String(cy)}" rx="38" ry="62" fill="url(#pocket)" stroke="#9aa3a8" stroke-width="2"/>`;
  });
  return [
    `<defs><linearGradient id="foil" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef1f3"/><stop offset="1" stop-color="#c9d0d4"/></linearGradient>`,
    `<radialGradient id="pocket"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d7dde0"/></radialGradient></defs>`,
    `<rect x="40" y="130" width="1120" height="560" rx="26" fill="url(#foil)" stroke="#aab3b8" stroke-width="3"/>`,
    ...pockets,
    `<rect x="${String(140 + columns * 98)}" y="160" width="${String(990 - columns * 98)}" height="500" rx="16" fill="#ffffff" opacity="0.92"/>`,
    `<rect x="${String(140 + columns * 98)}" y="160" width="${String(990 - columns * 98)}" height="14" fill="${spec.accent}"/>`,
    composition(spec, 170 + columns * 98, 240, 930 - columns * 98),
    text(170 + columns * 98, 620, spec.dosagePrinted, 30, { weight: 700, fill: spec.accent }),
  ].join("");
}

/** Carton front. */
function box(spec: DemoSpec): string {
  return [
    `<rect x="60" y="130" width="1080" height="560" rx="12" fill="#ffffff" stroke="#c3cacd" stroke-width="3"/>`,
    `<rect x="60" y="130" width="1080" height="110" rx="12" fill="${spec.accent}"/>`,
    text(100, 202, spec.dosagePrinted, 46, { weight: 800, fill: "#ffffff" }),
    composition(spec, 100, 310, 1000),
    text(100, 650, spec.packCount === null ? "" : `${String(spec.packCount)} ${spec.dosagePrinted.toLowerCase()}`, 28, { weight: 700, fill: spec.accent }),
  ].join("");
}

/** Bottle with a wrap-around label (syrup) or a small dropper bottle (eye drops). */
function bottle(spec: DemoSpec, dropper: boolean): string {
  const body = dropper
    ? `<rect x="120" y="300" width="170" height="360" rx="30" fill="#f4f7f8" stroke="#9aa3a8" stroke-width="3"/><path d="M165 300 L190 190 L220 190 L245 300 Z" fill="#ffffff" stroke="#9aa3a8" stroke-width="3"/>`
    : `<rect x="90" y="250" width="260" height="420" rx="40" fill="#8a4b12"/><rect x="150" y="170" width="140" height="90" rx="12" fill="#3b3f42"/>`;
  return [
    body,
    `<rect x="420" y="170" width="720" height="480" rx="18" fill="#ffffff" stroke="#c3cacd" stroke-width="3"/>`,
    `<rect x="420" y="170" width="720" height="18" fill="${spec.accent}"/>`,
    text(460, 250, spec.dosagePrinted, 40, { weight: 800, fill: spec.accent }),
    composition(spec, 460, 320, 640),
    text(460, 610, spec.packVolumeMl === null ? "" : `${spec.packVolumeMl} ml`, 30, { weight: 700 }),
  ].join("");
}

/** Pack artwork for the spec's layout. */
function artwork(spec: DemoSpec): string {
  switch (spec.layout) {
    case "foil":
      return foil(spec);
    case "box":
      return box(spec);
    case "bottle":
      return bottle(spec, false);
    case "dropper":
      return bottle(spec, true);
  }
}

/** Full SVG document for a demo strip. */
export function stripSvg(spec: DemoSpec): string {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${String(STRIP_WIDTH)}" height="${String(STRIP_HEIGHT)}" viewBox="0 0 ${String(STRIP_WIDTH)} ${String(STRIP_HEIGHT)}">`,
    `<rect width="${String(STRIP_WIDTH)}" height="${String(STRIP_HEIGHT)}" fill="#f6f8f7"/>`,
    artwork(spec),
    header(spec),
    footer(spec),
    "</svg>",
  ].join("");
}
