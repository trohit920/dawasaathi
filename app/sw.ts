/**
 * @file Service worker: precaches the app shell (not public/data), serves the catalogue
 * and Kendra data stale-while-revalidate once first fetched, and never caches /api/scan (photos are never stored).
 */
/// <reference lib="webworker" />
import { defaultCache } from "@serwist/next/worker";
import { NetworkOnly, type PrecacheEntry, Serwist, type SerwistGlobalConfig, StaleWhileRevalidate } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST ?? [],
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    { matcher: ({ url }) => url.pathname.startsWith("/api/"), handler: new NetworkOnly() },
    { matcher: ({ url }) => url.pathname.startsWith("/data/"), handler: new StaleWhileRevalidate({ cacheName: "dawasaathi-data" }) },
    { matcher: ({ url }) => url.pathname.startsWith("/demo/"), handler: new StaleWhileRevalidate({ cacheName: "dawasaathi-demo" }) },
    ...defaultCache,
  ],
});

serwist.addEventListeners();
