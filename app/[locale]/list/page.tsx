/**
 * @file "My list": the medicines checked this session, on one slip for the pharmacist.
 */
import { CONTAINER, LEDE, PAGE_TITLE } from "@/components/common/ui";
import { MyListSheet } from "@/components/list/MyListSheet";
import { getMessages } from "@/lib/i18n/t";
import { pageContext } from "@/lib/server/page-context";

/** List page. */
export default async function ListPage({ params }: { readonly params: Promise<{ locale: string }> }): Promise<React.JSX.Element> {
  const { locale, tag, t, messages } = pageContext((await params).locale);
  return (
    <div className={`${CONTAINER} py-8`}>
      <h1 className={`${PAGE_TITLE} no-print`}>{t("list.title")}</h1>
      <p className={`${LEDE} no-print`}>{t("list.lede")}</p>
      <div className="mt-6"><MyListSheet locale={locale} tag={tag} messages={messages} askEnglish={getMessages("en")["slip.ask"]} /></div>
    </div>
  );
}
