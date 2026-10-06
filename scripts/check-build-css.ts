/**
 * @file `npm run check:css` after a build: fails (exit 1) when the built CSS lacks a
 * Tailwind utility used only in a TSX file (stale build cache); see build-css-guard.ts.
 */
import { createLogger } from "../lib/observe/logger";
import { assertBuiltCssFresh, StaleBuildError } from "./build-css-guard";

const logger = createLogger({ component: "check-build-css" });
try {
  logger.info({ checked: assertBuiltCssFresh() }, "built CSS defines every arbitrary utility used in TSX");
} catch (error) {
  if (!(error instanceof StaleBuildError)) throw error;
  logger.error({ code: error.code }, error.message);
  process.exitCode = 1;
}
