/**
 * @file Accessibility statement (d2): the target standard, what the app does, known
 * limits and how it was checked (honestly: automatic tools only so far), and contact.
 */
import Link from "next/link";
import { LINK } from "@/components/common/ui";
import { InfoPage } from "@/components/info/InfoPage";
import { pageContext } from "@/lib/server/page-context";
import { ACCESSIBILITY_TARGET } from "@/lib/server/sign-off";

/** Accessibility page. */
export default async function AccessibilityPage({ params }: { readonly params: Promise<{ locale: string }> }): Promise<React.JSX.Element> {
  const { locale, t } = pageContext((await params).locale);
  return (
    <InfoPage title={t("a11y.title")} sections={[
      { title: t("a11y.target.title"), body: <p>{t("a11y.target.body", { standard: ACCESSIBILITY_TARGET })}</p> },
      { title: t("a11y.features.title"), body: <p>{t("a11y.features.body")}</p> },
      { title: t("a11y.limits.title"), body: <p>{t("a11y.limits.body")}</p> },
      { title: t("a11y.checked.title"), body: <p>{t("a11y.checked.body")}</p> },
      { title: t("a11y.contact.title"), body: <><p>{t("a11y.contact.body")}</p><Link href={`/${locale}/contact`} className={LINK}>{t("nav.grievance")}</Link></> },
    ]} />
  );
}
