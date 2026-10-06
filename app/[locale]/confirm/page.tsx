/**
 * @file S4 page shell: heading and the client confirm flow (reads ?demo=NN).
 */
import { Suspense } from "react";
import { CONTAINER_WIDE, LEDE, PAGE_TITLE } from "@/components/common/ui";
import { ConfirmFlow } from "@/components/confirm/ConfirmFlow";
import { pageContext } from "@/lib/server/page-context";

/** Confirm page. */
export default async function ConfirmPage({ params }: { readonly params: Promise<{ locale: string }> }): Promise<React.JSX.Element> {
  const { locale, t, messages } = pageContext((await params).locale);
  return (
    <div className={`${CONTAINER_WIDE} py-8`}>
      <h1 className={PAGE_TITLE}>{t("confirm.title")}</h1>
      <p className={LEDE}>{t("confirm.lede")}</p>
      <div className="mt-6">
        <Suspense fallback={<p>{t("common.loading")}</p>}><ConfirmFlow locale={locale} messages={messages} /></Suspense>
      </div>
    </div>
  );
}
