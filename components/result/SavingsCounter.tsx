"use client";
/**
 * @file The one memorable moment: two drawn strips, the strip's price per unit and the
 * Jan Aushadhi price per unit, with lengths on one linear scale. The generic strip
 * is cut to its true length while its price rolls down, once (written straight to the
 * DOM each frame, no re-render). Rendered only for a real
 * comparison (both per-unit prices, same unit, generic cheaper). Reduced motion shows
 * the final state; the final values are announced once, after the roll settles.
 */
import { formatRupees, type UnitKind } from "@/lib/match/pricing";
import { rational } from "@/lib/match/rational";
import type { Rational } from "@/lib/match/types";
import { useCallback, useRef } from "react";
import { StripBar, stripClip } from "./StripBar";
import { useRoll } from "./use-roll";

/** Precision for the bar fraction (parts per this many). */
const FRACTION_SCALE = 10_000n;

/** Props for SavingsCounter. */
export interface SavingsCounterProps {
  /** Strip (branded) price per unit, exact paise. */
  readonly branded: Rational;
  /** Jan Aushadhi price per unit, exact paise; must be lower than branded. */
  readonly generic: Rational;
  readonly unit: UnitKind;
  /** Label of the strip price ("Illustrative MRP (demo)" or "Printed MRP on your strip"). */
  readonly brandedLabel: string;
  /** Label of the generic price ("Jan Aushadhi price per unit"). */
  readonly genericLabel: string;
  /** Unit word for "/ unit". */
  readonly unitWord: string;
  /** "You save per unit: Rs 2.34". */
  readonly savingText: string;
  /** "(78%)" or similar. */
  readonly percentText: string;
  /** Full sentence for screen readers, announced once. */
  readonly announce: string;
}

/** generic / branded as a number in 0..1 (linear scale). */
export function priceFraction(generic: Rational, branded: Rational): number {
  const scaled = (generic.num * branded.den * FRACTION_SCALE) / (generic.den * branded.num);
  return Number(scaled) / Number(FRACTION_SCALE);
}

/** Paise value between two prices at a progress, rounded to whole paise. */
function between(from: Rational, to: Rational, progress: number): Rational {
  const a = Number(from.num) / Number(from.den);
  const b = Number(to.num) / Number(to.den);
  return rational(BigInt(Math.round(a + (b - a) * progress)));
}

/** The two-strips comparison. Server and first render show the final state. */
export function SavingsCounter(props: SavingsCounterProps): React.JSX.Element {
  const { branded, generic, brandedLabel, genericLabel, unitWord, savingText, percentText, announce } = props;
  const fraction = priceFraction(generic, branded);
  const final = formatRupees(generic);
  const price = useRef<HTMLSpanElement | null>(null);
  const clip = useRef<HTMLDivElement | null>(null);
  const onFrame = useCallback((progress: number): void => {
    if (price.current !== null) price.current.textContent = progress >= 1 ? final : formatRupees(between(branded, generic, progress));
    if (clip.current !== null) clip.current.style.clipPath = stripClip(1 - (1 - fraction) * progress);
  }, [final, branded, generic, fraction]);
  const settled = useRoll(onFrame);
  return (
    <div className="space-y-2" data-testid="savings-counter">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3" aria-hidden="true">
        <span className="font-semibold">{brandedLabel}</span>
        <span className="whitespace-nowrap"><span className="text-lead font-extrabold">{formatRupees(branded)}</span> <span className="font-semibold text-ink-soft">/ {unitWord}</span></span>
      </div>
      <StripBar fraction={1} tone="foil" />
      <p className="pt-3 font-semibold" aria-hidden="true">{genericLabel}</p>
      <StripBar fraction={fraction} tone="leaf" clipRef={clip} />
      <p className="text-[clamp(2.5rem,13vw,3.5rem)] leading-none font-extrabold text-leaf" aria-hidden="true"><span ref={price} className="whitespace-nowrap" data-testid="savings-price">{final}</span> <span className="text-body font-semibold text-ink-soft">/ {unitWord}</span></p>
      <p className="rounded-control bg-leaf-tint px-4 py-2.5 text-lead font-extrabold text-leaf-deep" aria-hidden="true">{savingText} <span className="font-semibold text-ink">{percentText}</span></p>
      <p className="sr-only" aria-live="polite" data-testid="savings-announce">{settled ? announce : ""}</p>
    </div>
  );
}
