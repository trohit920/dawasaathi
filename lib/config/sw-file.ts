/**
 * @file Service worker file name per build directory (pure). The default build (.next)
 * serves /sw.js. A per-user build (NEXT_DIST_DIR=.next-builder or .next-designer) writes
 * /sw-builder.js or /sw-designer.js, so parallel builds sharing public/ never overwrite
 * each other's precache manifest.
 */

const DEFAULT_DIST_DIR = ".next";
const PER_USER = /^\.next-([a-z0-9-]{1,32})$/u;

/** File name in public/ (and URL path) of the service worker for a build directory. */
export function swFileName(distDir: string | undefined): string {
  const match = PER_USER.exec(distDir ?? DEFAULT_DIST_DIR);
  return match === null ? "sw.js" : `sw-${match[1] ?? ""}.js`;
}
