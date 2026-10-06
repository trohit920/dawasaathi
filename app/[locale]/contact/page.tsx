/**
 * @file Contact and grievances (B4, DPDP grievance redressal): the grievance contact from
 * GRIEVANCE_CONTACT, or "Contact not yet configured" when it is unset; what to write; the
 * expected response time (PENDING OWNER SIGN-OFF); links to terms and privacy.
 */
import Link from "next/link";
import { LINK } from "@/components/common/ui";
import { InfoPage } from "@/components/info/InfoPage";
import { grievanceContact } from "@/lib/server/grievance";
import { pageContext } from "@/lib/server/page-context";
import { PENDING_OWNER_SIGN_OFF } from "@/lib/server/sign-off";

/** The contact value: an e-mail link, plain text, or "not configured". */
function ContactValue({ contact, unset }: { readonly contact: string | null; readonly unset: string }): React.JSX.Element {
  if (contact === null) return <p className="rule rule-turmeric font-semibold" data-testid="contact-unset">{unset}</p>;
  return contact.includes("@") ? <a href={`mailto:${contact}`} className={LINK} data-testid="contact-value">{contact}</a> : <p className="font-semibold" data-testid="contact-value">{contact}</p>;
}

/** Contact page. */
export default async function ContactPage({ params }: { readonly params: Promise<{ locale: string }> }): Promise<React.JSX.Element> {
  const { locale, t } = pageContext((await params).locale);
  return (
    <InfoPage title={t("nav.grievance")} lede={t("contact.lede")} sections={[
      { title: t("contact.officer.title"), body: <ContactValue contact={grievanceContact()} unset={t("contact.unset")} /> },
      { title: t("contact.write.title"), body: <p>{t("contact.write.body")}</p> },
      { title: t("contact.response.title"), body: <><p>{t("contact.response.body")}</p><p className="font-semibold" lang="en">{PENDING_OWNER_SIGN_OFF}</p></> },
      { title: t("contact.more.title"), body: <div className="flex flex-wrap gap-x-6"><Link href={`/${locale}/terms`} className={LINK}>{t("nav.terms")}</Link><Link href={`/${locale}/about`} className={LINK}>{t("about.privacy.title")}</Link></div> },
    ]} />
  );
}
