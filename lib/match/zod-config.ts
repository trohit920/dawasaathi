/**
 * @file Global zod configuration, imported first by every module that defines or runs
 * schemas. jitless disables zod's `new Function` fast path and its eval probe, which a
 * strict CSP (no 'unsafe-eval') reports as a violation even though zod catches it.
 * Validation results are identical; only the compiled fast path is skipped.
 */
import { z } from "zod";

z.config({ jitless: true });

/** Marker export so the module is not tree-shaken away. */
export const ZOD_JITLESS = true;
