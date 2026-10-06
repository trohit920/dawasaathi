/**
 * @file Guard used before anything serves a build (e2e, Lighthouse, screenshots, media):
 * every arbitrary-value Tailwind utility written in a TSX class string under app/ and
 * components/ must be defined in the built CSS of `${NEXT_DIST_DIR ?? ".next"}`. A stale
 * build cache fails here with a clear message instead of producing wrong screenshots.
 * `npm run build` removes the cache first (prebuild), so rebuilding fixes it.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DawaSaathiError } from "../lib/errors";
import { arbitraryUtilities, missingUtilities } from "../lib/config/css-classes";

/** Missing utilities named in the error message. */
const MISSING_SHOWN = 5;

/** The build's CSS is stale or missing. */
export class StaleBuildError extends DawaSaathiError {
  /** Wrap the reason. */
  public constructor(message: string) {
    super("STALE_BUILD_CSS", message);
  }
}

/** TSX files under a directory, recursively (tests excluded). */
function tsxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === "__tests__" ? [] : tsxFiles(join(dir, e.name))) : e.name.endsWith(".tsx") ? [join(dir, e.name)] : []));
}

/** Throw StaleBuildError unless the built CSS defines every TSX arbitrary utility; returns how many were checked. */
export function assertBuiltCssFresh(distDir: string = process.env.NEXT_DIST_DIR ?? ".next"): number {
  const cssDir = join(distDir, "static", "css");
  if (!existsSync(cssDir)) throw new StaleBuildError(`no build in ${distDir}: run npm run build`);
  const utilities = [...new Set(["app", "components"].flatMap(tsxFiles).flatMap((f) => arbitraryUtilities(readFileSync(f, "utf8"))))];
  const css = readdirSync(cssDir).filter((n) => n.endsWith(".css")).map((n) => readFileSync(join(cssDir, n), "utf8")).join("\n");
  const missing = missingUtilities(utilities, css);
  if (utilities.length === 0 || missing.length > 0) {
    throw new StaleBuildError(`built CSS in ${distDir} lacks ${String(missing.length)} utilities used in TSX (${missing.slice(0, MISSING_SHOWN).join(", ")}): the build cache was stale, run npm run build again`);
  }
  return utilities.length;
}
