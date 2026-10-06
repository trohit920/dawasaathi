/**
 * @file S5 page shell: heading and the client result flow (confirmed readings only).
 */
import { CONTAINER_WIDE, PAGE_TITLE } from "@/components/common/ui";
import { ResultFlow } from "@/components/result/ResultFlow";
import { pageContext } from "@/lib/server/page-context";

/** Result page. */
export default async function ResultPage({ params }: { readonly params: Promise<{ locale: string }> }): Promise<React.JSX.Element> {
  const { locale, tag, t, messages } = pageContext((await params).locale);
  return (
    <div className={`${CONTAINER_WIDE} py-8`}>
      <h1 className={`${PAGE_TITLE} mb-6`}>{t("result.title")}</h1>
      <ResultFlow locale={locale} tag={tag} messages={messages} />
    </div>
  );
}
