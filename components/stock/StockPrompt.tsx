"use client";
/**
 * @file "After your visit: did this Kendra have <generic>?" with two answers. Shown on the
 * slip and on a Kendra row once the user asked directions to it. One tap sends one report;
 * the reply is said in plain words (thanks, already reported today, too many, or not
 * available now). Always states that reports come from users and are not verified.
 */
import { useState } from "react";
import type { MessageKey, Translate } from "@/lib/i18n/t";
import { BUTTON_SMALL, META } from "../common/ui";
import { postStockReport, type StockReportState } from "./stock-client";

/** Props for StockPrompt. */
export interface StockPromptProps {
  readonly t: Translate;
  readonly locale: string;
  readonly storeCode: string;
  readonly drugCode: number;
  readonly generic: string;
  /** Catalogue snapshot id, or null while unknown (the buttons wait for it). */
  readonly dataVersion: string | null;
}

/** Message per reply. */
const REPLY: Readonly<Record<StockReportState, MessageKey>> = { thanks: "stock.thanks", already: "stock.already", busy: "report.rateLimited", unavailable: "stock.unavailable" };

/** The prompt. */
export function StockPrompt({ t, locale, storeCode, drugCode, generic, dataVersion }: StockPromptProps): React.JSX.Element {
  const [state, setState] = useState<StockReportState | "sending" | null>(null);
  const send = (found: boolean): void => {
    if (dataVersion === null) return;
    setState("sending");
    void postStockReport({ storeCode, drugCode, found, dataVersion, locale }).then(setState);
  };
  const done = state !== null && state !== "sending";
  return (
    <div className="mt-2 space-y-2 rounded-control bg-foil p-3" data-testid="stock-prompt">
      <p className="font-semibold">{t("stock.askAfter", { generic })}</p>
      {done ? <p role="status" className="font-semibold" data-testid="stock-reply" data-state={state}>{t(REPLY[state])}</p> : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={BUTTON_SMALL} disabled={dataVersion === null || state === "sending"} onClick={() => { send(true); }}>{t("stock.had")}</button>
          <button type="button" className={BUTTON_SMALL} disabled={dataVersion === null || state === "sending"} onClick={() => { send(false); }}>{t("stock.hadNot")}</button>
        </div>
      )}
      <p className={META}>{t("stock.disclaimer")}</p>
    </div>
  );
}
