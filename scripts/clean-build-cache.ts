/**
 * @file `prebuild`: remove `${NEXT_DIST_DIR ?? ".next"}/cache` before every `npm run build`.
 * A reused cache can serve a stale Tailwind CSS chunk, so utilities added in TSX files go
 * missing until globals.css changes. Removing the cache costs a slower build, never a
 * wrong one. `npm run check:css` verifies the result.
 */
import { rmSync } from "node:fs";
import { join } from "node:path";
import { createLogger } from "../lib/observe/logger";

const distDir = process.env.NEXT_DIST_DIR ?? ".next";
rmSync(join(distDir, "cache"), { recursive: true, force: true });
createLogger({ component: "prebuild" }).info({ removed: join(distDir, "cache") }, "build cache removed");
