"use client";
/**
 * @file Last-resort error page when a root layout itself fails: plain English (the
 * locale cannot be trusted here), a retry and the way home. Reports the error name only.
 */
import Link from "next/link";
import { useEffect } from "react";
import { reportClientError } from "@/lib/client/report-error";
import en from "@/lib/i18n/locales/en.json";
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/components/common/ui";
import "./globals.css";

/** Global error boundary. */
export default function GlobalError({ error, reset }: { readonly error: Error & { digest?: string }; readonly reset: () => void }): React.JSX.Element {
  const m = en.messages;
  useEffect(() => { reportClientError(error, "render"); }, [error]);
  return (
    <html lang="en-IN">
      <body>
        <main className="mx-auto max-w-3xl space-y-4 px-4 py-16">
          <h1 className="text-h2 font-extrabold">{m["error.title"]}</h1>
          <p className="text-lead text-ink-soft">{m["error.body"]}</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="button" onClick={reset} className={BUTTON_PRIMARY}>{m["error.retry"]}</button>
            <Link href="/" className={BUTTON_SECONDARY}>{m["error.home"]}</Link>
          </div>
          <p className="rule font-semibold">{m["footer.disclaimer"]}</p>
        </main>
      </body>
    </html>
  );
}
