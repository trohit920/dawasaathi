/**
 * @file S3 consent: the photo leaves the phone for an AI service outside India and is
 * not stored by DawaSaathi. Nothing can be uploaded before the user accepts. Links to
 * the terms, and offers typing the medicine instead of sending a photo.
 */
import Link from "next/link";
import type { Translate } from "@/lib/i18n/t";
import { BUTTON_PRIMARY, BUTTON_SECONDARY, LINK } from "../common/ui";

/** Props for ConsentGate. */
export interface ConsentGateProps {
  readonly t: Translate;
  readonly locale: string;
  readonly onAccept: () => void;
}

/** Consent notice with an explicit accept button. */
export function ConsentGate({ t, locale, onAccept }: ConsentGateProps): React.JSX.Element {
  return (
    <section className="space-y-4 rounded-sheet bg-foil p-5 md:p-6" aria-labelledby="consent-title">
      <h2 id="consent-title" className="text-h3 font-bold">{t("scan.consent.title")}</h2>
      <p className="max-w-[38em] text-lead" data-testid="consent-text">{t("scan.consent.body")}</p>
      <Link href={`/${locale}/terms`} className={LINK}>{t("scan.consent.terms")}</Link>
      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={onAccept} className={BUTTON_PRIMARY}>{t("scan.consent.agree")}</button>
        <Link href={`/${locale}/type`} className={BUTTON_SECONDARY}>{t("type.cta")}</Link>
      </div>
    </section>
  );
}
