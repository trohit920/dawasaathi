/**
 * @file Root layout for every localized page: html lang, fonts, header and footer.
 * All locales are generated statically; unknown locales are 404.
 */
import type { Metadata, Viewport } from "next";
import { ErrorListeners } from "@/components/common/ErrorListeners";
import { BrowserCheck } from "@/components/layout/BrowserCheck";
import { Footer } from "@/components/layout/Footer";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { FONT_VARIABLES } from "@/lib/fonts";
import { LOCALES } from "@/lib/i18n/config";
import { pageContext } from "@/lib/server/page-context";
import "../globals.css";

export const dynamicParams = false;
/** The nonce CSP needs per-request rendering (Next.js applies the nonce at render time). */
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#132a4e", width: "device-width", initialScale: 1 };

/** Static locale params. */
export function generateStaticParams(): { locale: string }[] {
  return LOCALES.map((locale) => ({ locale }));
}

/** Localized title and description. */
export async function generateMetadata({ params }: { readonly params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { t } = pageContext((await params).locale);
  return { title: t("meta.title"), description: t("meta.description"), manifest: "/manifest.webmanifest" };
}

/** Locale root layout. */
export default async function LocaleLayout({ children, params }: { readonly children: React.ReactNode; readonly params: Promise<{ locale: string }> }): Promise<React.JSX.Element> {
  const ctx = pageContext((await params).locale);
  return (
    <html lang={ctx.tag} className={FONT_VARIABLES}>
      <head><BrowserCheck /></head>
      <body className="flex min-h-screen flex-col">
        <SiteHeader locale={ctx.locale} t={ctx.t} brand={ctx.t("meta.title")} />
        <main className="min-h-[100svh] flex-1">{children}</main>
        <Footer {...ctx.footer} locale={ctx.locale} t={ctx.t} />
        <ErrorListeners />
      </body>
    </html>
  );
}
