/**
 * @file S5 desktop column: what the user confirmed on S4, printed like the strip's
 * composition block, so the verdict can be read against it. Hidden on phones (the
 * "back to check the strip" action sits with the other actions, once).
 */
import type { Reading } from "@/lib/match/reading";
import type { Translate } from "@/lib/i18n/t";
import { matchedText, releaseText, strengthText } from "../confirm/ComponentRow";
import { displayMolecule } from "@/lib/client/display-name";

/** Props for ConfirmedSummary. */
export interface ConfirmedSummaryProps {
  readonly t: Translate;
  readonly reading: Reading;
  readonly dosage: string;
}

/** The summary sheet. */
export function ConfirmedSummary({ t, reading, dosage }: ConfirmedSummaryProps): React.JSX.Element {
  return (
    <aside className="hidden md:block" aria-label={t("result.confirmed")}>
      <div className="sticky top-6 rounded-sheet bg-foil p-5">
        <p className="font-semibold text-ink-soft">{t("result.confirmed")}</p>
        <ul className="perforated-list mt-2">
          {reading.components.map((c) => (
            <li key={`${c.molecule}-${c.value}`} className="py-3">
              <p className="text-lead font-extrabold capitalize" lang="en">{displayMolecule(c.molecule)}{c.saltForm === null ? "" : ` ${c.saltForm}`}</p>
              <p className="font-semibold" lang="en">{c.eqTo === null ? strengthText(c) : matchedText(c, t)}</p>
              <p>{t("confirm.release.row", { text: releaseText(c, t) })}</p>
            </li>
          ))}
          <li className="py-3 font-semibold">{dosage}</li>
        </ul>
      </div>
    </aside>
  );
}
