/**
 * @file Shared server-side page context: validated locale, messages, translator and
 * footer lines. Invalid locales trigger the 404 page.
 */
import { notFound } from "next/navigation";
import { localDemoState } from "../config/local-demo";
import { isLocale, type Locale, localeInfo } from "../i18n/config";
import { getMessages, type Messages, reviewStatus, type Translate, translator } from "../i18n/t";
import { formatIstDate } from "../time/ist";
import { dataMeta } from "./data-meta";

/** Everything a localized server page needs. */
export interface PageContext {
  readonly locale: Locale;
  readonly tag: string;
  readonly messages: Messages;
  readonly t: Translate;
  readonly footer: { readonly disclaimer: string; readonly dataLine: string | null; readonly reviewLine: string | null; readonly localDemoLine: string | null };
}

/** Resolve the context for a locale route parameter. */
export function pageContext(raw: string): PageContext {
  if (!isLocale(raw)) {
    notFound();
  }
  const messages = getMessages(raw);
  const t = translator(messages);
  const tag = localeInfo(raw).tag;
  const meta = dataMeta();
  const fetched = meta.catalogueFetchedUtc;
  return {
    locale: raw,
    tag,
    messages,
    t,
    footer: {
      disclaimer: t("footer.disclaimer"),
      dataLine: fetched === null ? null : t("footer.data", { date: formatIstDate(fetched, tag) }),
      reviewLine: reviewStatus(raw) === "SOURCE" ? null : t("footer.review"),
      localDemoLine: localDemoState(process.env) === "on" ? t("demo.localMode") : null,
    },
  };
}
