/**
 * @file Visual tokens for every film: white paper, charcoal ink, one teal accent, amber
 * only for caution. Sans type only (Noto Sans, Noto Sans Devanagari).
 */

/** Colour tokens. */
export const COLOR = {
  paper: "#ffffff",
  ink: "#1f2a2e",
  inkSoft: "#4a5a5f",
  line: "#d5dcde",
  mist: "#f3f6f6",
  teal: "#0f6e6e",
  tealDark: "#0b5555",
  tealTint: "#e3f1ef",
  amber: "#b26a00",
  amberText: "#8a4b00",
  amberTint: "#fff1dc",
} as const;

/** Font stacks (loaded in Root). */
export const FONT = {
  latin: "Noto Sans",
  devanagari: "Noto Sans Devanagari",
} as const;

/** Font family for a language. */
export function fontFor(language: string): string {
  return language === "hi" ? `'${FONT.devanagari}', '${FONT.latin}', sans-serif` : `'${FONT.latin}', '${FONT.devanagari}', sans-serif`;
}

/** Frames per second for every composition. */
export const FPS = 30;
