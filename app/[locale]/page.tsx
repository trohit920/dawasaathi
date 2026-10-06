/**
 * @file S2: home. The headline, the drawn strip back showing what to photograph, the
 * three ways in (scan, type, demo), how it works in three real steps, and the safety line.
 */
import Link from "next/link";
import { SafetyLine } from "@/components/common/SafetyLine";
import { BUTTON_PRIMARY, BUTTON_SECONDARY, CONTAINER_WIDE } from "@/components/common/ui";
import { StripIllustration } from "@/components/home/StripIllustration";
import { pageContext } from "@/lib/server/page-context";

/** Home page. */
export default async function Home({ params }: { readonly params: Promise<{ locale: string }> }): Promise<React.JSX.Element> {
  const { locale, t } = pageContext((await params).locale);
  const steps = [t("home.how.1"), t("home.how.2"), t("home.how.3")];
  return (
    <div className={`${CONTAINER_WIDE} py-8 md:py-12`}>
      <div className="md:grid md:grid-cols-2 md:items-center md:gap-12">
        <div>
          <h1 className="text-h2 font-extrabold md:text-h1">{t("home.title")}</h1>
          <p className="mt-3 max-w-[34em] text-lead text-ink-soft">{t("home.lede")}</p>
          <div className="mt-6 md:hidden"><StripIllustration /></div>
          <div className="mt-6 flex flex-col gap-3">
          <Link href={`/${locale}/scan`} className={BUTTON_PRIMARY}>{t("home.scan")}</Link>
          <Link href={`/${locale}/type`} className={BUTTON_SECONDARY} data-testid="home-type">{t("type.cta")}</Link>
          <Link href={`/${locale}/demo`} className={BUTTON_SECONDARY}>{t("home.demo")}</Link>
          </div>
        </div>
        <div className="hidden md:block"><StripIllustration /></div>
      </div>
      <section className="mt-12 max-w-[38em]" aria-labelledby="how">
        <h2 id="how" className="text-h3 font-bold">{t("home.how.title")}</h2>
        <ol className="mt-4 space-y-3">
          {steps.map((step, i) => (
            <li key={step} className="flex gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pocket bg-foil text-lead font-extrabold">{i + 1}</span>
              <span className="pt-1 text-lead">{step}</span>
            </li>
          ))}
        </ol>
      </section>
      <div className="mt-10 max-w-[38em]"><SafetyLine text={t("safety.line")} /></div>
    </div>
  );
}
