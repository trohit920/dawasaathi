"use client";
/**
 * @file Shown when the stored reading is malformed (for example edited by hand): a plain
 * message and a restart button that clears the flow and reloads the home page (a full
 * navigation, so no screen effect can redirect in between), or type the medicine instead.
 * No match is ever shown.
 */
import type { Translate } from "@/lib/i18n/t";
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from "./ui";

/** Props for CorruptFlow. */
export interface CorruptFlowProps {
  readonly t: Translate;
  readonly locale: string;
  readonly onRestart: () => void;
}

/** The message and restart button. */
export function CorruptFlow({ t, locale, onRestart }: CorruptFlowProps): React.JSX.Element {
  return (
    <div role="alert" className="space-y-4" data-testid="flow-corrupt">
      <p className="rule text-lead font-semibold">{t("flow.corrupt")}</p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="button" className={BUTTON_PRIMARY} onClick={() => { onRestart(); window.location.assign(`/${locale}`); }}>{t("flow.restart")}</button>
        <button type="button" className={BUTTON_SECONDARY} onClick={() => { onRestart(); window.location.assign(`/${locale}/type`); }}>{t("type.cta")}</button>
      </div>
    </div>
  );
}
