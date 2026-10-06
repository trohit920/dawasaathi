/**
 * @file Where the e2e tests, screenshots and Lighthouse runs find the app. The port
 * defaults to 3300 so test runs never reuse a developer server on 3000; override with
 * E2E_PORT, or point at any server with E2E_BASE_URL. The server serves the build in
 * NEXT_DIST_DIR (next.config.ts distDir), so each working copy user tests its own build:
 * the builder uses NEXT_DIST_DIR=.next-builder E2E_PORT=3100.
 */

import { swFileName } from "../lib/config/sw-file";

/** Default port for test servers (kept away from the usual dev port 3000). */
export const DEFAULT_TEST_PORT = 3300;

/** Port the test server listens on. */
export const TEST_PORT = Number(process.env.E2E_PORT ?? DEFAULT_TEST_PORT);

/** Service worker URL of the build under test (see lib/config/sw-file.ts). */
export const TEST_SW_URL = `/${swFileName(process.env.NEXT_DIST_DIR)}`;

/** Base URL of the app under test. */
export const TEST_BASE_URL: string = process.env.E2E_BASE_URL ?? `http://localhost:${String(TEST_PORT)}`;
