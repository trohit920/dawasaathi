/**
 * @file Kendra map dots for the films: the fetched Kendra coordinates (verified
 * locations only), thinned to one dot per 0.1 degree cell. No map outline is drawn; the
 * dots alone show where Kendras are.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createLogger } from "../../lib/observe/logger";

/** Two decimals of a degree is about 1 km: enough for a dot. */
const DOT_DECIMALS = 2;

const ROOT = join(import.meta.dirname, "..", "..");
const OUT = join(import.meta.dirname, "..", "src", "generated", "kendra-dots.json");
const CELL_DEG = 0.1;
const logger = createLogger({ component: "collect-dots" });

const index = JSON.parse(readFileSync(join(ROOT, "public/data/kendras/index.json"), "utf8")) as { rows: [number, number, number, number][] };
const cells = new Map<string, [number, number]>();
for (const [lat, lng] of index.rows) {
  const key = `${String(Math.round(lat / CELL_DEG))}:${String(Math.round(lng / CELL_DEG))}`;
  if (!cells.has(key)) cells.set(key, [Number(lat.toFixed(DOT_DECIMALS)), Number(lng.toFixed(DOT_DECIMALS))]);
}
const dots = [...cells.values()].sort((a, b) => b[0] - a[0] || a[1] - b[1]);
writeFileSync(OUT, `${JSON.stringify({ cellDeg: CELL_DEG, kendras: index.rows.length, dots })}\n`);
logger.info({ kendras: index.rows.length, dots: dots.length }, "kendra dots written");
