/**
 * @file The safety line shown on every result: confirm before switching. Drawn with the
 * red-line rule (the Indian packaging sign for "ask a doctor") in full ink.
 */

/** Props for SafetyLine. */
export interface SafetyLineProps {
  readonly text: string;
}

/** Prominent, always-visible safety reminder. */
export function SafetyLine({ text }: SafetyLineProps): React.JSX.Element {
  return (
    <p role="note" data-testid="safety-line" className="rule py-1 text-lead font-semibold text-ink">
      {text}
    </p>
  );
}
