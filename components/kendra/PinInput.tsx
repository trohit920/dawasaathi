"use client";
/**
 * @file S6 PIN code search (validated locally, looked up in the bundled PIN index).
 */
import { useState } from "react";
import { isValidPin } from "@/lib/kendra/pin";
import type { Translate } from "@/lib/i18n/t";
import { BUTTON_SECONDARY, INPUT, LABEL, NOTE_ALERT } from "../common/ui";

/** Props for PinInput. */
export interface PinInputProps {
  readonly t: Translate;
  readonly onPin: (pin: string) => void;
  /** Called when the entered PIN is malformed, so stale results can be cleared. */
  readonly onInvalid: () => void;
}

/** The PIN form. */
export function PinInput({ t, onPin, onInvalid }: PinInputProps): React.JSX.Element {
  const [pin, setPin] = useState("");
  const [invalid, setInvalid] = useState(false);
  const submit = (e: React.SyntheticEvent<HTMLFormElement>): void => {
    e.preventDefault();
    const ok = isValidPin(pin);
    setInvalid(!ok);
    if (ok) {
      onPin(pin.trim());
    } else {
      onInvalid();
    }
  };
  return (
    <form onSubmit={submit} className="space-y-2">
      <label htmlFor="pin" className={LABEL}>{t("kendra.pin")}</label>
      <div className="flex gap-2">
        <input id="pin" inputMode="numeric" autoComplete="postal-code" maxLength={6} className={`${INPUT} min-h-14 text-lead tracking-wider`} value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/gu, "")); }} />
        <button type="submit" className={`${BUTTON_SECONDARY} shrink-0`}>{t("kendra.pin.search")}</button>
      </div>
      {invalid ? <p role="alert" className={NOTE_ALERT}>{t("kendra.pin.invalid")}</p> : null}
    </form>
  );
}
