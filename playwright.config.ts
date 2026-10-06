/**
 * @file Playwright configuration for end-to-end tests and screenshots.
 * Uses the system Chrome (no browser downloads) with a phone and a desktop project.
 * The server runs on TEST_PORT (default 3300), never on the developer port 3000.
 */
import { defineConfig } from "@playwright/test";
import { TEST_BASE_URL, TEST_PORT } from "./scripts/test-server";

const BASE_URL = TEST_BASE_URL;

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: BASE_URL, channel: "chrome", trace: "off" },
  projects: [
    {
      name: "mobile-390",
      use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
    },
    { name: "desktop-1440", use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: { command: `npx next start -p ${String(TEST_PORT)}`, url: BASE_URL, reuseExistingServer: true, timeout: 120_000 },
});
