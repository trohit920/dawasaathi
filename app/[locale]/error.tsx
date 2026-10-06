"use client";
/**
 * @file S11: friendly error page for a localized route (never shows a stack trace),
 * in the page's language, with retry, home and the typed-entry path. Only this
 * locale's catalogue is loaded, and only when an error happens (English until then),
 * so the error boundary adds nothing to every page's bundle.
 */
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { reportClientError } from "@/lib/client/report-error";
import { isLocale } from "@/lib/i18n/config";
import en from "@/lib/i18n/locales/en.json";
import type { Messages } from "@/lib/i18n/t";
import { MessagePanel } from "@/components/common/MessagePanel";
import { BUTTON_PRIMARY, BUTTON_SECONDARY, CONTAINER } from "@/components/common/ui";

/** Error boundary for localized pages. */
export default function LocaleError({ error, reset }: { readonly error: Error; readonly reset: () => void }): React.JSX.Element {
  const params = useParams<{ locale: string }>();
  const locale = isLocale(params.locale) ? params.locale : "en";
  const [m, setM] = useState<Messages>(en.messages);
  useEffect(() => { reportClientError(error, "render"); }, [error]);
  useEffect(() => {
    if (locale === "en") return;
    import(`@/lib/i18n/locales/${locale}.json`).then((mod: { messages: Messages }) => { setM(mod.messages); }).catch(() => { setM(en.messages); });
  }, [locale]);
  return (
    <div className={`${CONTAINER} py-16`}>
      <MessagePanel title={m["error.title"]} body={m["error.body"]} mark="stop">
        <button type="button" onClick={reset} className={BUTTON_PRIMARY}>{m["error.retry"]}</button>
        <Link href={`/${locale}/type`} className={BUTTON_SECONDARY}>{m["type.cta"]}</Link>
        <a href={`/${locale}`} className={BUTTON_SECONDARY}>{m["error.home"]}</a>
      </MessagePanel>
    </div>
  );
}
