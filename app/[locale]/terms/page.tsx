/**
 * @file Terms of use (d1): information only, not medical advice. Draft text, marked
 * PENDING OWNER SIGN-OFF until the owner approves it.
 */
import Link from "next/link";
import { LINK } from "@/components/common/ui";
import { InfoPage } from "@/components/info/InfoPage";
import { pageContext } from "@/lib/server/page-context";
import { PENDING_OWNER_SIGN_OFF } from "@/lib/server/sign-off";

/** Terms page. */
export default async function TermsPage({ params }: { readonly params: Promise<{ locale: string }> }): Promise<React.JSX.Element> {
  const { locale, t } = pageContext((await params).locale);
  return (
    <InfoPage title={t("terms.title")} status={PENDING_OWNER_SIGN_OFF} sections={[
      { title: t("terms.info.title"), body: <><p>{t("terms.info.body")}</p><p className="rule font-semibold">{t("safety.line")}</p></> },
      { title: t("terms.data.title"), body: <p>{t("terms.data.body")}</p> },
      { title: t("terms.privacy.title"), body: <p>{t("terms.privacy.body")}</p> },
      { title: t("terms.independent.title"), body: <p>{t("footer.disclaimer")}</p> },
      { title: t("terms.contact.title"), body: <Link href={`/${locale}/contact`} className={LINK}>{t("nav.grievance")}</Link> },
    ]} />
  );
}
