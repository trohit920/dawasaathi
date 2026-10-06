/**
 * @file Site header: wordmark with the blister mark (no logos), compact navigation and
 * a language switch that names the current language. Wraps on small screens instead of
 * scrolling sideways.
 */
import Link from "next/link";
import { localeInfo } from "@/lib/i18n/config";
import type { Translate } from "@/lib/i18n/t";
import { BrandMark } from "../common/Mark";
import { CONTAINER_WIDE } from "../common/ui";

/** Props for SiteHeader. */
export interface SiteHeaderProps {
  readonly locale: string;
  readonly t: Translate;
  readonly brand: string;
}

/** The header. */
export function SiteHeader({ locale, t, brand }: SiteHeaderProps): React.JSX.Element {
  const links: [string, string][] = [[`/${locale}/demo`, t("nav.demo")], [`/${locale}/kendras`, t("nav.kendras")], [`/${locale}/list`, t("nav.list")], [`/${locale}/about`, t("nav.about")]];
  const info = localeInfo(locale);
  return (
    <header className="no-print border-b border-foil-edge bg-paper">
      <div className={`${CONTAINER_WIDE} flex flex-wrap items-center justify-between gap-x-6 pt-2 md:flex-nowrap md:py-2`}>
        <Link href={`/${locale}`} className="tap flex items-center gap-2.5 text-lead font-extrabold text-ink">
          <BrandMark />
          {brand}
        </Link>
        <Link href="/" className="tap inline-flex items-center rounded-full border-2 border-ink px-4 font-semibold text-ink md:order-last" data-testid="language-switch">
          <span className="sr-only">{`${t("nav.language")}: `}</span>
          <span lang={info.tag}>{info.nativeName}</span>
        </Link>
        <nav aria-label={t("nav.home")} className="-ml-2 flex w-full gap-x-1 flex-wrap items-center md:ml-auto md:w-auto md:justify-end">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="tap inline-flex items-center px-2 font-semibold text-ink hover:underline hover:underline-offset-8 md:px-3">{label}</Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
