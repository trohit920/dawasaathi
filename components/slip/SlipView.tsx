/**
 * @file The slip itself, for one medicine or a whole list: request line (in the user's
 * language and English), each medicine's matched generic and drug code, the composition
 * as confirmed (medicines separated by perforation), the data version and the safety
 * line. Prints as plain black on white.
 */
import { SafetyLine } from "../common/SafetyLine";
import type { SlipEntry } from "./slip-model";

/** Props for SlipView. */
export interface SlipViewProps {
  readonly entries: readonly SlipEntry[];
  readonly ask: string;
  /** The request line in English, or null when the page is already English. */
  readonly askEnglish: string | null;
  readonly compositionLabel: string;
  readonly safety: string;
  readonly demoMarker: string | null;
  readonly dataLine: string | null;
  /** "Ask your pharmacist", shown on unmatched medicines of a combined slip; null on a single slip. */
  readonly askLabel?: string | null;
}

/** One medicine block. */
function Entry({ entry, compositionLabel, askLabel }: { readonly entry: SlipEntry; readonly compositionLabel: string; readonly askLabel: string | null }): React.JSX.Element {
  return (
    <div className="space-y-2">
      {entry.generics.length === 0 && askLabel !== null ? <p className="rule rule-turmeric text-lead font-extrabold" data-testid="slip-ask-pharmacist">{askLabel}</p> : null}
      {entry.generics.length === 0 ? null : <ul className="space-y-1 text-h3 font-extrabold leading-tight" lang="en">{entry.generics.map((g) => <li key={g}>{g}</li>)}</ul>}
      <p className="font-semibold">{compositionLabel}</p>
      <ul className="text-lead" lang="en">{entry.composition.map((c) => <li key={c}>{c}</li>)}</ul>
    </div>
  );
}

/** The slip. */
export function SlipView({ entries, ask, askEnglish, compositionLabel, safety, demoMarker, dataLine, askLabel = null }: SlipViewProps): React.JSX.Element {
  return (
    <article className="print-plain overflow-hidden rounded-sheet border-2 border-ink bg-paper" data-testid="slip">
      <div className="space-y-4 p-5 md:p-6">
        {demoMarker === null ? null : <p className="rounded-control border-2 border-dashed border-ink px-3 py-2 text-lead font-extrabold" data-testid="slip-demo-marker">{demoMarker}</p>}
        <p className="text-lead font-bold" data-testid="slip-ask">{ask}</p>
        {askEnglish === null ? null : <p lang="en" className="text-body">{askEnglish}</p>}
        <div className="perforated-list space-y-0 [&>*]:py-3">{entries.map((e) => <Entry key={e.composition.join("|")} entry={e} compositionLabel={compositionLabel} askLabel={askLabel} />)}</div>
        {dataLine === null ? null : <p className="text-body" data-testid="data-version">{dataLine}</p>}
        <SafetyLine text={safety} />
      </div>
    </article>
  );
}
