/**
 * @file The one sheet per result screen: a verdict line with its shaped mark, coloured
 * by outcome, and the outcome's content. Tones map to matcher outcomes only.
 */
import { VerdictMark, type MarkKind } from "./Mark";

/** Visual tone of a verdict. */
export type VerdictTone = "match" | "stop" | "unsure" | "neutral";

/** Props for VerdictSheet. */
export interface VerdictSheetProps {
  readonly tone: VerdictTone;
  readonly title: string;
  readonly testId: string;
  readonly children?: React.ReactNode;
}

/** Sheet frame and band classes per tone. */
const TONE: Readonly<Record<VerdictTone, { readonly sheet: string; readonly band: string; readonly mark: MarkKind }>> = {
  match: { sheet: "border-leaf", band: "bg-leaf-tint text-leaf-deep", mark: "match" },
  stop: { sheet: "border-redline", band: "bg-red-tint text-ink", mark: "stop" },
  unsure: { sheet: "border-foil-edge", band: "bg-turmeric-tint text-ink", mark: "unsure" },
  neutral: { sheet: "border-foil-edge", band: "bg-foil text-ink", mark: "empty" },
};

/** The verdict sheet. */
export function VerdictSheet({ tone, title, testId, children }: VerdictSheetProps): React.JSX.Element {
  const t = TONE[tone];
  return (
    <section className={`print-plain overflow-hidden rounded-sheet border-2 bg-paper ${t.sheet}`} data-testid={testId} aria-labelledby={`${testId}-title`}>
      <div className={`flex items-center gap-3 px-4 py-3.5 md:px-5 ${t.band}`}>
        <VerdictMark kind={t.mark} />
        <h2 id={`${testId}-title`} className="text-lead font-extrabold">{title}</h2>
      </div>
      {children === undefined ? null : <div className="space-y-4 p-4 md:p-5">{children}</div>}
    </section>
  );
}
