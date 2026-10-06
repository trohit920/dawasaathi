/**
 * @file S3 status line: reading in progress, or a plain-language error with the way
 * forward: the demo strips when photo reading is unavailable, and always the option to
 * type the medicine instead.
 */
import Link from "next/link";
import type { MessageKey, Translate } from "@/lib/i18n/t";
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from "../common/ui";

/** Upload state shown to the user. */
export type UploadState = { readonly kind: "idle" } | { readonly kind: "uploading" } | { readonly kind: "error"; readonly messageKey: MessageKey; readonly unavailable: boolean };

/** Props for UploadStatus. */
export interface UploadStatusProps {
  readonly t: Translate;
  readonly state: UploadState;
  readonly locale: string;
}

/** The status block. */
export function UploadStatus({ t, state, locale }: UploadStatusProps): React.JSX.Element | null {
  if (state.kind === "idle") {
    return null;
  }
  if (state.kind === "uploading") {
    return <p role="status" className="rule rule-turmeric text-lead font-semibold">{t("scan.uploading")}</p>;
  }
  return (
    <div role="alert" className="space-y-3" data-testid="scan-error">
      <p className={`rule text-lead font-semibold ${state.unavailable ? "rule-turmeric" : ""}`}>{t(state.messageKey)}</p>
      <div className="flex flex-col gap-3 sm:flex-row">
        {state.unavailable ? <Link href={`/${locale}/demo`} className={BUTTON_PRIMARY}>{t("scan.unavailable.link")}</Link> : null}
        <Link href={`/${locale}/type`} className={BUTTON_SECONDARY} data-testid="scan-error-type">{t("type.cta")}</Link>
      </div>
    </div>
  );
}
