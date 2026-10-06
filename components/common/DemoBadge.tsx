/**
 * @file Badge marking any demo-derived content as illustrative and synthetic.
 */

/** Props for DemoBadge. */
export interface DemoBadgeProps {
  readonly text: string;
}

/** Ink capsule reading "Illustrative demo: synthetic image" (translated). */
export function DemoBadge({ text }: DemoBadgeProps): React.JSX.Element {
  return <span data-testid="demo-badge" className="inline-flex min-h-8 items-center rounded-full bg-ink px-3.5 py-0.5 text-meta font-semibold text-paper">{text}</span>;
}
