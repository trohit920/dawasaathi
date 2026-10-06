"use client";
/**
 * @file Installs the app-wide window error and unhandled-rejection listeners once, per
 * .dev/contracts/error-reporting.md. Sends only the error name, route pattern and kind.
 */
import { useEffect } from "react";
import { reportClientError } from "@/lib/client/report-error";

/** Renders nothing; reports uncaught errors. */
export function ErrorListeners(): null {
  useEffect(() => {
    const onError = (e: ErrorEvent): void => { reportClientError(e.error, "window-error"); };
    const onRejection = (e: PromiseRejectionEvent): void => { reportClientError(e.reason, "unhandled-rejection"); };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
