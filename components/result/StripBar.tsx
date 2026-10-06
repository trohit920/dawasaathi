/**
 * @file One drawn blister strip used by the savings comparison. Its visible length is a
 * fraction of the full strip (linear in price per unit), cut with a clip so the pockets
 * keep their size: a cheaper price reads as a shorter piece of the same strip.
 */

/** Pockets on a full-length strip. */
export const STRIP_POCKETS = 10;
const POCKET_KEYS = Array.from({ length: STRIP_POCKETS }, (_, i) => i);
/** Corner radius of the strip (px), matched by the clip. */
const STRIP_RADIUS_PX = 10;
const PERCENT = 100;
/** Decimal places kept in the data-fraction attribute (for tests). */
const FRACTION_DIGITS = 4;
/** Decimal places in the clip percentage. */
const CLIP_DIGITS = 2;

/** Props for StripBar. */
export interface StripBarProps {
  /** Visible fraction of the full strip, 0 to 1. */
  readonly fraction: number;
  readonly tone: "foil" | "leaf";
  /** Element whose clip the savings roll animates (optional). */
  readonly clipRef?: React.Ref<HTMLDivElement>;
}

/** Strip and pocket classes per tone. */
const TONE = {
  foil: { strip: "border-foil-edge bg-foil", pocket: "border border-foil-edge bg-paper" },
  leaf: { strip: "border-leaf-deep bg-leaf", pocket: "bg-paper/30" },
} as const;

/** CSS clip that shows the first `fraction` of the strip. */
export function stripClip(fraction: number): string {
  const hidden = (1 - Math.max(0, Math.min(1, fraction))) * PERCENT;
  return `inset(0 ${hidden.toFixed(CLIP_DIGITS)}% 0 0 round ${String(STRIP_RADIUS_PX)}px)`;
}

/** The strip. Decorative: the prices beside it carry the meaning. */
export function StripBar({ fraction, tone, clipRef }: StripBarProps): React.JSX.Element {
  const clamped = Math.max(0, Math.min(1, fraction));
  const t = TONE[tone];
  return (
    <div aria-hidden="true" className="h-11 w-full" data-fraction={clamped.toFixed(FRACTION_DIGITS)}>
      <div ref={clipRef} className={`flex h-full items-center gap-1 rounded-[10px] border-2 px-1.5 ${t.strip}`} style={{ clipPath: stripClip(clamped) }}>
        {POCKET_KEYS.map((k) => <span key={k} className={`pocket min-w-0 ${t.pocket}`} />)}
      </div>
    </div>
  );
}
