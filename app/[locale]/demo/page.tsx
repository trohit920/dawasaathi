/**
 * @file S8: demo gallery. Twelve code-drawn strips as a ruled list (each strip keeps
 * its own box or strip shape, so rows differ); each opens the confirm screen with its
 * derived reading.
 */
import { CONTAINER_WIDE, LEDE, PAGE_TITLE } from "@/components/common/ui";
import { DemoCard } from "@/components/demo/DemoCard";
import { DEMO_GALLERY } from "@/lib/demo/gallery";
import { pageContext } from "@/lib/server/page-context";

/** Demo gallery page. */
export default async function DemoPage({ params }: { readonly params: Promise<{ locale: string }> }): Promise<React.JSX.Element> {
  const { locale, t, messages } = pageContext((await params).locale);
  return (
    <div className={`${CONTAINER_WIDE} py-8`}>
      <h1 className={PAGE_TITLE}>{t("demo.title")}</h1>
      <p className={LEDE}>{t("demo.lede")}</p>
      <div className="mt-6 border-b border-foil-edge">
        {DEMO_GALLERY.map((spec, i) => (
          <DemoCard key={spec.id} spec={spec} locale={locale} messages={messages} priority={i === 0} />
        ))}
      </div>
    </div>
  );
}
