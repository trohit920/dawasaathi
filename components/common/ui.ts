/**
 * @file Shared Tailwind class strings for actions, inputs, sheets and chips, so every
 * screen uses the same large tap targets and contrast. Actions are always strip ink;
 * verdict colours (leaf, red line, turmeric) never appear on a button.
 */

/** Primary action: filled strip ink, 56 px tall. The only class string with `bg-brand`. */
export const BUTTON_PRIMARY = "tap inline-flex min-h-14 items-center justify-center gap-2 rounded-control border-2 border-brand bg-brand px-5 py-3 text-center text-lead font-semibold leading-snug text-paper hover:bg-brand-dark disabled:border-foil-edge disabled:bg-foil disabled:text-ink-soft";
/** Secondary action: ink outline on paper. */
export const BUTTON_SECONDARY = "tap inline-flex min-h-14 items-center justify-center gap-2 rounded-control border-2 border-ink bg-paper px-5 py-3 text-center text-lead font-semibold leading-snug text-ink hover:bg-foil";
/** Small secondary action (row-level, for example Edit), 48 px tall. */
export const BUTTON_SMALL = "tap inline-flex items-center justify-center gap-2 rounded-control border-2 border-ink bg-paper px-5 py-2 text-body font-semibold text-ink hover:bg-foil";
/** Quiet text action: underlined ink. */
export const BUTTON_QUIET = "tap inline-flex items-center justify-center rounded-control px-3 py-2 text-body font-semibold text-ink underline underline-offset-4";
/** Quiet destructive text action (Remove). */
export const BUTTON_QUIET_DANGER = "tap inline-flex items-center justify-center rounded-control px-3 py-2 text-body font-semibold text-redline underline underline-offset-4";
/** Plain link inside running text or lists, with a 48 px target. */
export const LINK = "tap inline-flex items-center font-semibold text-ink underline underline-offset-4";
/** Page container. */
export const CONTAINER = "mx-auto w-full max-w-3xl px-4 md:px-8";
/** Wide page container for two-column screens at desktop widths. */
export const CONTAINER_WIDE = "mx-auto w-full max-w-6xl px-4 md:px-8";
/** Form input and select. */
export const INPUT = "tap w-full rounded-control border-2 border-foil-edge bg-paper px-3 py-2 text-body text-ink focus:border-ink";
/** Form label. */
export const LABEL = "block font-semibold";
/** Page title. */
export const PAGE_TITLE = "text-h2 font-extrabold";
/** Page lede under the title. */
export const LEDE = "mt-2 max-w-[38em] text-lead text-ink-soft";
/** Small secondary text (dates, counts). */
export const META = "text-meta text-ink-soft";
/** A turmeric-ruled caution note in full ink (readable in sunlight). */
export const NOTE_CAUTION = "rule rule-turmeric font-semibold text-ink";
/** A red-ruled note (blocked, wrong, error). */
export const NOTE_ALERT = "rule font-semibold text-ink";
/** Status chip (capsule). */
export const CHIP = "inline-flex min-h-8 items-center gap-2 rounded-full bg-foil px-3.5 py-0.5 text-meta font-semibold text-ink";
