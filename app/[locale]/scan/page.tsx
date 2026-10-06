/**
 * @file S3 page shell: heading and the client scan flow.
 */
import { CONTAINER, PAGE_TITLE } from "@/components/common/ui";
import { ScanFlow } from "@/components/scan/ScanFlow";
import { pageContext } from "@/lib/server/page-context";

/** Scan page. */
export default async function ScanPage({ params }: { readonly params: Promise<{ locale: string }> }): Promise<React.JSX.Element> {
  const { locale, t, messages } = pageContext((await params).locale);
  return (
    <div className={`${CONTAINER} py-8`}>
      <h1 className={`${PAGE_TITLE} mb-6`}>{t("scan.title")}</h1>
      <ScanFlow locale={locale} messages={messages} />
    </div>
  );
}
