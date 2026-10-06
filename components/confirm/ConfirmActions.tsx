/**
 * @file S4 actions: confirm the reading, add an ingredient, or say it is wrong
 * (which tells the user to show the strip to a pharmacist; nothing is matched). After
 * "This is wrong" the advice comes first and confirm is demoted below it.
 */
import type { Translate } from "@/lib/i18n/t";
import { BUTTON_PRIMARY, BUTTON_QUIET, BUTTON_SECONDARY, BUTTON_SMALL } from "../common/ui";

/** Props for ConfirmActions. */
export interface ConfirmActionsProps {
  readonly t: Translate;
  readonly onConfirm: () => void;
  readonly onAdd: () => void;
  readonly wrong: boolean;
  readonly onWrong: () => void;
  readonly canConfirm: boolean;
}

/** The action bar. */
export function ConfirmActions({ t, onConfirm, onAdd, wrong, onWrong, canConfirm }: ConfirmActionsProps): React.JSX.Element {
  return (
    <div className="mt-8 flex flex-col gap-3">
      {wrong ? <p role="status" className="rule rounded-control bg-red-tint py-3 pr-3 text-lead font-semibold text-ink" data-testid="wrong-advice">{t("confirm.wrong.body")}</p> : null}
      <button type="button" onClick={onConfirm} disabled={!canConfirm} className={wrong ? BUTTON_SECONDARY : BUTTON_PRIMARY} data-testid="confirm-button">{t("confirm.confirm")}</button>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={onAdd} className={BUTTON_SMALL} data-field="add-component">{t("confirm.add")}</button>
        {wrong ? null : <button type="button" onClick={onWrong} className={BUTTON_QUIET}>{t("confirm.wrong")}</button>}
      </div>
    </div>
  );
}
