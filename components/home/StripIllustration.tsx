/**
 * @file Home illustration: the back of a foil strip with scan-frame corners around the
 * composition block, showing which part to photograph. Static, decorative inline SVG.
 */

/** Pocket columns drawn along the top of the strip. */
const POCKET_COUNT = 5;
const POCKETS = Array.from({ length: POCKET_COUNT }, (_, i) => i);
/** Left edge of the first pocket (SVG units). */
const POCKET_X0 = 26;
/** Horizontal pitch between pockets (SVG units). */
const POCKET_PITCH = 66;

/** The drawn strip. */
export function StripIllustration(): React.JSX.Element {
  return (
    <svg aria-hidden="true" viewBox="0 0 360 230" className="h-auto w-full" role="presentation">
      <rect x="4" y="4" width="352" height="222" rx="18" fill="var(--color-foil)" stroke="var(--color-foil-edge)" strokeWidth="2" />
      {POCKETS.map((i) => <rect key={i} x={POCKET_X0 + i * POCKET_PITCH} y="20" width="46" height="30" rx="9" fill="var(--color-paper)" stroke="var(--color-foil-edge)" strokeWidth="1.5" />)}
      <path d="M8 64h344" stroke="var(--color-foil-edge)" strokeWidth="2" strokeDasharray="6 6" />
      <g fill="var(--color-ink)" fontFamily="var(--font-latin), sans-serif">
        <text x="42" y="98" fontSize="13">Each film coated tablet contains:</text>
        <text x="42" y="126" fontSize="17" fontWeight="800">Telmisartan IP</text>
        <text x="318" y="126" fontSize="17" fontWeight="800" textAnchor="end">40 mg</text>
        <text x="42" y="152" fontSize="17" fontWeight="800">Amlodipine IP</text>
        <text x="318" y="152" fontSize="17" fontWeight="800" textAnchor="end">5 mg</text>
        <text x="42" y="200" fontSize="12" fill="var(--color-ink-soft)">M.R.P. Rs ... per strip of 10</text>
      </g>
      <g fill="none" stroke="var(--color-ink)" strokeWidth="4" strokeLinecap="round">
        <path d="M30 92v-14h18M312 78h18v14M30 154v14h18M312 168h18v-14" />
      </g>
    </svg>
  );
}
