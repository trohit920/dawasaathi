/**
 * @file S11: friendly 404 for any unknown URL (outside every root layout).
 */
import { headers } from "next/headers";
import Link from "next/link";
import { MessagePanel } from "@/components/common/MessagePanel";
import { BUTTON_PRIMARY, CONTAINER } from "@/components/common/ui";
import { BrowserCheck } from "@/components/layout/BrowserCheck";
import { Footer } from "@/components/layout/Footer";
import { FONT_VARIABLES } from "@/lib/fonts";
import { getMessages } from "@/lib/i18n/t";
import "./globals.css";

/** Global 404 page (rendered per request so its scripts get the CSP nonce). */
export default async function GlobalNotFound(): Promise<React.JSX.Element> {
  await headers();
  const en = getMessages("en");
  return (
    <html lang="en-IN" className={FONT_VARIABLES}>
      <head><BrowserCheck /></head>
      <body className="flex min-h-screen flex-col">
        <main className={`${CONTAINER} flex-1 py-16`}>
          <MessagePanel title={en["notFound.title"]} body={en["notFound.body"]}>
            <Link href="/" className={BUTTON_PRIMARY}>{en["error.home"]}</Link>
          </MessagePanel>
        </main>
        <Footer disclaimer={en["footer.disclaimer"]} dataLine={null} reviewLine={null} />
      </body>
    </html>
  );
}
