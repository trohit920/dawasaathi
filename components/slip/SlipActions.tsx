"use client";
/**
 * @file Slip actions: print (or save as PDF from the print dialog), save as an image made
 * on the phone, share on WhatsApp, read aloud, and report a problem.
 */
import Link from "next/link";
import { useState } from "react";
import type { Translate } from "@/lib/i18n/t";
import { BUTTON_PRIMARY, BUTTON_SECONDARY, LINK, NOTE_ALERT } from "../common/ui";
import { ReadAloud, type SpeechPart } from "./ReadAloud";
import { downloadBlob, type ImageLine, slipPng } from "./save-image";
import { ShareWhatsApp } from "./ShareWhatsApp";

/** File name of the saved slip image. */
const IMAGE_NAME = "dawasaathi-slip.png";

/** Props for SlipActions. */
export interface SlipActionsProps {
  readonly t: Translate;
  readonly locale: string;
  readonly tag: string;
  readonly shareText: string;
  readonly speech: readonly SpeechPart[];
  readonly imageLines: readonly ImageLine[];
}

/** The action row. */
export function SlipActions({ t, locale, tag, shareText, speech, imageLines }: SlipActionsProps): React.JSX.Element {
  const [saveFailed, setSaveFailed] = useState(false);
  const save = (): void => {
    setSaveFailed(false);
    slipPng(imageLines).then((blob) => { downloadBlob(blob, IMAGE_NAME); }).catch(() => { setSaveFailed(true); });
  };
  return (
    <div className="no-print space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button type="button" onClick={() => { window.print(); }} className={BUTTON_PRIMARY}>{t("slip.print")}</button>
        <button type="button" onClick={save} className={BUTTON_SECONDARY} data-testid="slip-save">{t("slip.save")}</button>
        <ShareWhatsApp text={shareText} label={t("slip.share")} />
        <ReadAloud parts={speech} tag={tag} label={t("slip.read")} noVoice={t("slip.noVoice")} />
      </div>
      {saveFailed ? <p role="alert" className={NOTE_ALERT}>{t("slip.saveFailed")}</p> : null}
      <Link href={`/${locale}/report`} className={LINK} data-testid="report-link">{t("report.cta")}</Link>
    </div>
  );
}
