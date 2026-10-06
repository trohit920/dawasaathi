/**
 * @file Report a problem with a result, slip or Kendra (B4). The context (what kind of
 * result, drug codes, store code) comes from the link that opened the page.
 */
import { CONTAINER, LEDE, PAGE_TITLE } from "@/components/common/ui";
import { ReportForm } from "@/components/report/ReportForm";
import { reportContext } from "@/components/report/report-model";
import { grievanceContact } from "@/lib/server/grievance";
import { pageContext } from "@/lib/server/page-context";

/** First value of a query parameter. */
function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/** Report page. */
export default async function ReportPage({ params, searchParams }: { readonly params: Promise<{ locale: string }>; readonly searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<React.JSX.Element> {
  const { locale, t, messages } = pageContext((await params).locale);
  const q = await searchParams;
  const [kind, codes, store] = [first(q.kind), first(q.codes), first(q.store)];
  const context = reportContext({ ...(kind === undefined ? {} : { kind }), ...(codes === undefined ? {} : { codes }), ...(store === undefined ? {} : { store }) });
  return (
    <div className={`${CONTAINER} py-8`}>
      <h1 className={PAGE_TITLE}>{t("report.title")}</h1>
      <p className={LEDE}>{t("report.lede")}</p>
      <div className="mt-6"><ReportForm locale={locale} messages={messages} context={context} contact={grievanceContact()} /></div>
    </div>
  );
}
