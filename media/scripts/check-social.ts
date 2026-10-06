/**
 * @file Checks the filled social copy: every X post is at most 280 weighted characters,
 * and every file starts with a STATUS line. Exits 1 listing each problem.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createLogger } from "../../lib/observe/logger";
import { POST_SEPARATOR, X_LIMIT, xLength } from "../src/lib/social";

const SOCIAL = join(import.meta.dirname, "..", "social");
const STATUS_RE = /^STATUS: (READY|BLOCKED \(.+\))$/u;
const logger = createLogger({ component: "check-social" });
const problems: string[] = [];
const lengths: Record<string, number[]> = {};

for (const platform of ["x", "linkedin"]) {
  for (const file of readdirSync(join(SOCIAL, platform)).filter((f) => f.endsWith(".md")).sort()) {
    const [status = "", ...rest] = readFileSync(join(SOCIAL, platform, file), "utf8").split("\n");
    if (!STATUS_RE.test(status)) problems.push(`${platform}/${file}: first line is not a STATUS line`);
    if (platform !== "x") continue;
    const posts = rest.join("\n").split(POST_SEPARATOR.trim()).map((p) => p.trim()).filter((p) => p !== "");
    lengths[file] = posts.map(xLength);
    posts.forEach((post, i) => { if (xLength(post) > X_LIMIT) problems.push(`x/${file} post ${String(i + 1)}: ${String(xLength(post))} > ${String(X_LIMIT)}`); });
  }
}
if (problems.length > 0) {
  logger.error({ problems }, "social copy check failed");
  process.exitCode = 1;
} else {
  logger.info({ xLengths: lengths }, "social copy within limits");
}
