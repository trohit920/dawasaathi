"use client";
/**
 * @file Report a problem (B4): pick a reason, add an optional note (no name or phone),
 * send. If the report service is missing or down, the same details can be e-mailed to
 * the grievance contact instead; without a contact the page says so plainly.
 */
import { useState } from "react";
import { installIdHeaders } from "@/lib/client/install-id";
import { useFlow } from "@/lib/client/use-flow";
import { entrySourceOf } from "@/lib/flow/scan-state";
import { useT } from "@/lib/client/use-t";
import type { MessageKey, Messages } from "@/lib/i18n/t";
import { BUTTON_PRIMARY, INPUT, LABEL, LINK, META, NOTE_ALERT, NOTE_CAUTION } from "../common/ui";
import { useDataVersion } from "../common/use-data-version";
import { mailtoFallback, MAX_NOTE, REASONS, type ReportContext, type ReportReason, type ReportState, reportBody, stateForStatus } from "./report-model";

/** Props for ReportForm. */
export interface ReportFormProps {
  readonly locale: string;
  readonly messages: Messages;
  readonly context: ReportContext;
  readonly contact: string | null;
}

/** Label key per reason. */
const REASON_LABEL: Readonly<Record<ReportReason, MessageKey>> = {
  "wrong-medicine": "report.reason.medicine", "wrong-price": "report.reason.price", "kendra-closed-or-moved": "report.reason.closed",
  "wrong-location": "report.reason.location", translation: "report.reason.translation", other: "report.reason.other",
};
/** Message per final state. */
const STATE_TEXT: Readonly<Record<Exclude<ReportState, "fallback">, MessageKey>> = { sent: "report.sent", invalid: "report.invalid", "rate-limited": "report.rateLimited" };

/** The form. */
export function ReportForm({ locale, messages, context, contact }: ReportFormProps): React.JSX.Element {
  const t = useT(messages);
  const age = useDataVersion();
  const { state: flow } = useFlow();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [state, setState] = useState<ReportState | "sending" | null>(null);
  const reasons = REASONS[context.kind === "KENDRA" ? "kendra" : "result"];
  const body = reason === null ? null : reportBody(context, reason, note, { dataVersion: age?.version.snapshotId ?? "unknown", locale, source: entrySourceOf(flow) ?? "photo" });
  const send = (e: React.SyntheticEvent<HTMLFormElement>): void => {
    e.preventDefault();
    if (body === null) return;
    setState("sending");
    fetch("/api/report", { method: "POST", headers: { "content-type": "application/json", ...installIdHeaders() }, body: JSON.stringify(body) })
      .then((r) => { setState(stateForStatus(r.status)); })
      .catch(() => { setState("fallback"); });
  };
  if (state === "sent") return <p role="status" className="rule rule-turmeric text-lead font-semibold" data-testid="report-sent">{t("report.sent")}</p>;
  const mailto = body === null ? null : mailtoFallback(contact, t("report.subject"), body);
  return (
    <form onSubmit={send} className="space-y-6" data-testid="report-form">
      <fieldset className="space-y-2">
        <legend className="mb-2 text-lead font-extrabold">{t("report.reason")}</legend>
        {reasons.map((r) => (
          <label key={r} className="tap flex items-center gap-3 rounded-control border-2 border-foil-edge px-4 py-2 has-[:checked]:border-ink has-[:checked]:bg-foil">
            <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => { setReason(r); }} className="h-5 w-5 accent-ink" />
            <span className="font-semibold">{t(REASON_LABEL[r])}</span>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="report-note" className={LABEL}>{t("report.note")}</label>
        <p id="report-note-hint" className={META}>{t("report.noteHint")}</p>
        <textarea id="report-note" aria-describedby="report-note-hint" maxLength={MAX_NOTE} rows={4} className={`${INPUT} min-h-28`} value={note} onChange={(e) => { setNote(e.target.value); }} />
      </div>
      {state === "invalid" || state === "rate-limited" ? <p role="alert" className={NOTE_ALERT}>{t(STATE_TEXT[state])}</p> : null}
      {state === "fallback" ? <div role="alert" className="space-y-2" data-testid="report-fallback"><p className={NOTE_CAUTION}>{t("report.unavailable")}</p>{mailto === null ? <p className="font-semibold" data-testid="contact-unset">{t("contact.unset")}</p> : <a href={mailto} className={LINK}>{t("report.email")}</a>}</div> : null}
      <button type="submit" className={`${BUTTON_PRIMARY} w-full`} disabled={reason === null || state === "sending"} data-testid="report-send">{state === "sending" ? t("report.sending") : t("report.send")}</button>
    </form>
  );
}
