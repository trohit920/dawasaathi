/**
 * @file Site footer on every page: the independence disclaimer (translated, plus the
 * English original), data source with fetch date in IST, translation review status, and
 * links to terms, accessibility and grievance pages.
 */
import Link from "next/link";
import type { Translate } from "@/lib/i18n/t";
import { CONTAINER_WIDE, LINK } from "../common/ui";

/** English disclaimer, always shown verbatim. */
export const DISCLAIMER_EN = "Independent project, not affiliated with PMBI or the Government of India.";

/** Props for Footer. */
export interface FooterProps {
  readonly disclaimer: string;
  readonly dataLine: string | null;
  readonly reviewLine: string | null;
  /** "Local demo mode" note (LOCAL_DEMO=1 on the owner's machine), else null or absent. */
  readonly localDemoLine?: string | null;
  /** Locale for footer links; null on pages outside a locale (picker, 404). */
  readonly locale?: string | null;
  readonly t?: Translate | null;
}

/** Footer links to the information pages. */
function FooterLinks({ locale, t }: { readonly locale: string; readonly t: Translate }): React.JSX.Element {
  const links: [string, string][] = [[`/${locale}/terms`, t("nav.terms")], [`/${locale}/accessibility`, t("nav.accessibility")], [`/${locale}/contact`, t("nav.grievance")], [`/${locale}/evals`, t("nav.evals")]];
  return (
    <nav aria-label={t("footer.links")} className="no-print -ml-3 flex flex-wrap">
      {links.map(([href, label]) => <Link key={href} href={href} className={`${LINK} px-3`}>{label}</Link>)}
    </nav>
  );
}

/** The footer. */
export function Footer({ disclaimer, dataLine, reviewLine, localDemoLine = null, locale = null, t = null }: FooterProps): React.JSX.Element {
  return (
    <footer className="mt-16 bg-foil py-8 text-ink">
      <div className={`${CONTAINER_WIDE} space-y-1.5 text-meta`}>
        <p className="text-body font-bold" data-testid="footer-disclaimer">{disclaimer}</p>
        {disclaimer === DISCLAIMER_EN ? null : <p lang="en" className="text-body font-bold">{DISCLAIMER_EN}</p>}
        {dataLine === null ? null : <p>{dataLine}</p>}
        {reviewLine === null ? null : <p>{reviewLine}</p>}
        {localDemoLine === null ? null : <p className="font-semibold" data-testid="local-demo-note">{localDemoLine}</p>}
        {locale === null || t === null ? null : <div className="pt-2"><FooterLinks locale={locale} t={t} /></div>}
      </div>
    </footer>
  );
}
