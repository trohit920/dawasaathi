/**
 * @file Root layout for the language picker (the only page outside a locale).
 */
import type { Metadata, Viewport } from "next";
import { ErrorListeners } from "@/components/common/ErrorListeners";
import { BrowserCheck } from "@/components/layout/BrowserCheck";
import { Footer } from "@/components/layout/Footer";
import { FONT_VARIABLES } from "@/lib/fonts";
import { getMessages } from "@/lib/i18n/t";
import "../globals.css";

const EN = getMessages("en");

/** The nonce CSP needs per-request rendering. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: EN["meta.title"], description: EN["meta.description"], manifest: "/manifest.webmanifest" };
export const viewport: Viewport = { themeColor: "#132a4e", width: "device-width", initialScale: 1 };

/** Picker root layout. */
export default function PickerLayout({ children }: { readonly children: React.ReactNode }): React.JSX.Element {
  return (
    <html lang="en-IN" className={FONT_VARIABLES}>
      <head><BrowserCheck /></head>
      <body className="flex min-h-screen flex-col">
        <main className="flex-1">{children}</main>
        <Footer disclaimer={EN["footer.disclaimer"]} dataLine={null} reviewLine={null} />
        <ErrorListeners />
      </body>
    </html>
  );
}
