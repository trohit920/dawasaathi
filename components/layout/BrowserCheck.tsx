/**
 * @file Loads public/browser-check.js first in head (contract error-reporting.md), with
 * the request's CSP nonce, so a too-old browser gets a plain message instead of a
 * broken page.
 */
import { headers } from "next/headers";

/** The script tag (server component). */
export async function BrowserCheck(): Promise<React.JSX.Element> {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  // eslint-disable-next-line @next/next/no-sync-scripts -- must run before the app bundle, by design
  return <script nonce={nonce} src="/browser-check.js" />;
}
