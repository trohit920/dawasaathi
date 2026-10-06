/**
 * @file S5 non-match outcomes: no safe match (reason only, never another product),
 * not in the list, cannot verify, and readings that need correcting. Each is one
 * verdict sheet with a shaped mark.
 */
import Link from "next/link";
import { InvalidInputReason, type NoMatchReason } from "@/lib/match/types";
import type { MessageKey, Translate } from "@/lib/i18n/t";
import { BUTTON_SECONDARY } from "../common/ui";
import { VerdictSheet } from "../common/VerdictSheet";

/** Props shared by the outcome cards. */
export interface OutcomeProps {
  readonly t: Translate;
}

/** Same molecules exist but not identical. Carries the reason only. */
export function NoSafeMatchCard({ t, reason }: OutcomeProps & { readonly reason: NoMatchReason }): React.JSX.Element {
  const what = t(`reason.${reason}` as MessageKey);
  return (
    <VerdictSheet tone="stop" title={t("result.noSafe.title")} testId="no-safe-match">
      <p className="text-lead">{t("result.noSafe.body", { what })}</p>
    </VerdictSheet>
  );
}

/** Not found in the Jan Aushadhi list: a neutral fact, no verdict colour. */
export function NotInCatalogueCard({ t }: OutcomeProps): React.JSX.Element {
  return (
    <VerdictSheet tone="neutral" title={t("result.notIn.title")} testId="not-in-catalogue">
      <p className="text-lead">{t("result.notIn.body")}</p>
    </VerdictSheet>
  );
}

/** The list may include this medicine, but its row cannot be checked: no product, price or code. */
export function CannotVerifyCard({ t }: OutcomeProps): React.JSX.Element {
  return (
    <VerdictSheet tone="unsure" title={t("result.cannotVerify.title")} testId="cannot-verify">
      <p className="text-lead">{t("result.cannotVerify.body")}</p>
    </VerdictSheet>
  );
}

/** Typed entry: a salt name the user kept without a suggestion, which the list does not know. Never "not in the list". */
export function TypedUnknownCard({ t, names, typeHref }: OutcomeProps & { readonly names: readonly string[]; readonly typeHref: string }): React.JSX.Element {
  return (
    <VerdictSheet tone="unsure" title={t("result.typedUnknown.title")} testId="typed-unrecognised">
      <p className="text-lead">{t("result.typedUnknown.body", { text: names.join(", ") })}</p>
      <Link href={typeHref} className={BUTTON_SECONDARY}>{t("type.title")}</Link>
    </VerdictSheet>
  );
}

/** Reasons that mean the salt name itself is not one the list knows. */
const UNKNOWN_SALT: ReadonlySet<InvalidInputReason> = new Set([InvalidInputReason.MoleculeTextInvalid, InvalidInputReason.MissingMolecule]);

/** The confirmed reading could not be used; send the user back to correct it. */
export function InvalidCard({ t, href, typeHref, reason }: OutcomeProps & { readonly href: string; readonly typeHref: string; readonly reason: InvalidInputReason }): React.JSX.Element {
  const unknownSalt = UNKNOWN_SALT.has(reason);
  return (
    <VerdictSheet tone="stop" title={t("result.invalid.title")} testId="invalid-input">
      <p className="text-lead" data-reason={reason}>{t(unknownSalt ? "result.invalid.molecule" : "result.invalid.body")}</p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href={href} className={BUTTON_SECONDARY}>{t("result.backToConfirm")}</Link>
        <Link href={typeHref} className={BUTTON_SECONDARY}>{t("type.cta")}</Link>
      </div>
    </VerdictSheet>
  );
}
