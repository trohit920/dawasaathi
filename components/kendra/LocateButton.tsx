"use client";
/**
 * @file S6 "use my location": the position is used only in the browser, never sent.
 */
import { useState } from "react";
import type { Translate } from "@/lib/i18n/t";
import { BUTTON_PRIMARY, META, NOTE_ALERT } from "../common/ui";

/** Props for LocateButton. */
export interface LocateButtonProps {
  readonly t: Translate;
  readonly onLocated: (lat: number, lng: number) => void;
}

const GEO_TIMEOUT_MS = 10_000;

/** Ask the browser for the position (it never leaves the phone). */
export function requestLocation(onLocated: (lat: number, lng: number) => void, onDenied: () => void): void {
  navigator.geolocation.getCurrentPosition(
    (pos) => { onLocated(pos.coords.latitude, pos.coords.longitude); },
    onDenied,
    { enableHighAccuracy: false, timeout: GEO_TIMEOUT_MS },
  );
}

/** The button and its note. */
export function LocateButton({ t, onLocated }: LocateButtonProps): React.JSX.Element {
  const [denied, setDenied] = useState(false);
  const locate = (): void => { requestLocation(onLocated, () => { setDenied(true); }); };
  return (
    <div className="space-y-2">
      <button type="button" onClick={locate} className={`${BUTTON_PRIMARY} w-full`}>{t("kendra.locate")}</button>
      <p className={META}>{t("kendra.locate.note")}</p>
      {denied ? <p role="alert" className={NOTE_ALERT}>{t("kendra.locate.denied")}</p> : null}
    </div>
  );
}
