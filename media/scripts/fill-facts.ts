/**
 * @file Fills every media template from src/generated/facts.json: narration
 * (narration/*.tmpl.txt), carousel slides (graphics/carousel/*.tmpl.html) and social
 * copy (social/templates/**). Any unresolved fact fails the build (exit 1); social posts
 * whose facts are pending, or that carry a manual blocker, get STATUS: BLOCKED.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createLogger } from "../../lib/observe/logger";
import type { Fact } from "../src/lib/fact-build";
import { fillTemplate, UnresolvedFactError } from "../src/lib/fill";
import { renderPost } from "../src/lib/social";

const MEDIA = join(import.meta.dirname, "..");
const TEMPLATE_SUFFIX = ".tmpl";
const logger = createLogger({ component: "fill-facts" });

/** Template files in a directory with the given final extension. */
function templates(dir: string, ext: string): string[] {
  return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(`${TEMPLATE_SUFFIX}${ext}`)).sort() : [];
}

/** Fill one directory of plain templates, writing next to them without ".tmpl". */
function fillDir(dir: string, ext: string, facts: Readonly<Record<string, Fact>>): number {
  const files = templates(dir, ext);
  for (const file of files) {
    const out = fillTemplate(readFileSync(join(dir, file), "utf8"), facts, file);
    writeFileSync(join(dir, file.replace(TEMPLATE_SUFFIX, "")), out);
  }
  return files.length;
}

/** Fill social templates from social/templates/PLATFORM into social/PLATFORM (day-NN.md). */
function fillSocial(facts: Readonly<Record<string, Fact>>): { ready: number; blocked: number } {
  const root = join(MEDIA, "social", "templates");
  let ready = 0;
  let blocked = 0;
  for (const platform of existsSync(root) ? readdirSync(root) : []) {
    for (const file of templates(join(root, platform), ".md")) {
      const post = renderPost(readFileSync(join(root, platform, file), "utf8"), facts, `${platform}/${file}`);
      const out = join(MEDIA, "social", platform, file.replace(TEMPLATE_SUFFIX, ""));
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, post.text);
      if (post.blocked) blocked += 1;
      else ready += 1;
    }
  }
  return { ready, blocked };
}

const facts = JSON.parse(readFileSync(join(MEDIA, "src", "generated", "facts.json"), "utf8")) as Record<string, Fact>;
try {
  const narration = fillDir(join(MEDIA, "narration"), ".txt", facts);
  const slides = fillDir(join(MEDIA, "graphics", "carousel"), ".html", facts) + fillDir(join(MEDIA, "graphics"), ".html", facts);
  const social = fillSocial(facts);
  logger.info({ narration, slides, ...social }, "templates filled");
} catch (error) {
  if (error instanceof UnresolvedFactError) {
    logger.error({ error: error.message }, "unresolved fact: build fails");
    process.exit(1);
  }
  throw error;
}
