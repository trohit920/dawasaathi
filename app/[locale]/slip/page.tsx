/**
 * @file S7 page shell: heading and the client slip.
 */
import { CONTAINER, PAGE_TITLE } from "@/components/common/ui";
import { SlipSheet } from "@/components/slip/SlipSheet";
import { getMessages } from "@/lib/i18n/t";
import { pageContext } from "@/lib/server/page-context";

/** Slip page. */
export default async function SlipPage({ params }: { readonly params: Promise<{ locale: string }> }): Promise<React.JSX.Element> {
  const { locale, tag, t, messages } = pageContext((await params).locale);
  return (
    <div className={`${CONTAINER} py-8`}>
      <h1 className={`${PAGE_TITLE} no-print mb-6`}>{t("slip.title")}</h1>
      <SlipSheet locale={locale} tag={tag} messages={messages} askEnglish={getMessages("en")["slip.ask"]} askHelpEnglish={getMessages("en")["slip.askHelp"]} />
    </div>
  );
}
