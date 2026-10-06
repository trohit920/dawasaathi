/**
 * @file Playwright global setup: refuse to test a build whose CSS is stale (see
 * scripts/build-css-guard.ts). Skipped when E2E_BASE_URL points at a remote server.
 */
import { assertBuiltCssFresh } from "../scripts/build-css-guard";

/** Run once before all tests. */
export default function globalSetup(): void {
  if (process.env.E2E_BASE_URL === undefined) assertBuiltCssFresh();
}
