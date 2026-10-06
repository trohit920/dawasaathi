/**
 * @file Typed entry page: type the medicine from the strip instead of sending a photo,
 * then check it on the confirm screen.
 */
import { CONTAINER, LEDE, PAGE_TITLE } from "@/components/common/ui";
import { TypeEntry } from "@/components/type/TypeEntry";
import { pageContext } from "@/lib/server/page-context";

/** Typed entry page. */
export default async function TypePage({ params }: { readonly params: Promise<{ locale: string }> }): Promise<React.JSX.Element> {
  const { locale, t, messages } = pageContext((await params).locale);
  return (
    <div className={`${CONTAINER} py-8`}>
      <h1 className={PAGE_TITLE}>{t("type.title")}</h1>
      <p className={LEDE}>{t("type.lede")}</p>
      <div className="mt-6"><TypeEntry locale={locale} messages={messages} /></div>
    </div>
  );
}
