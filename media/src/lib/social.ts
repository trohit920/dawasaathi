/**
 * @file Social copy (pure): templates with a small header (platform, blocker) and one or
 * more posts separated by "---post---". Rendering fills facts, marks the file
 * "STATUS: BLOCKED (reason)" when a fact is pending or a manual blocker is set, and
 * measures each X post with X's weighted character count (URLs count 23).
 */
import type { Fact } from "./fact-build";
import { fillTemplate, pendingKeys } from "./fill";

/** Separator between posts of a thread. */
export const POST_SEPARATOR = "\n---post---\n";
/** X limit in weighted characters. */
export const X_LIMIT = 280;
const URL_WEIGHT = 23;
const LIGHT_WEIGHT = 1;
const HEAVY_WEIGHT = 2;
/** Code point ranges X counts as weight 1 (twitter-text v3 config). */
const LIGHT_RANGES = [{ lo: 0, hi: 4351 }, { lo: 8192, hi: 8205 }, { lo: 8208, hi: 8223 }, { lo: 8242, hi: 8247 }] as const;
const URL_RE = /https?:\/\/\S+/gu;
const HEADER_RE = /^<!--([\s\S]*?)-->\n/u;
const BLOCKER_RE = /^blocker:\s*(.+)$/mu;

/** A rendered social file. */
export interface RenderedPost {
  readonly text: string;
  readonly posts: readonly string[];
  readonly blocked: boolean;
  readonly reason: string | null;
}

/** X weighted length of one post. */
export function xLength(post: string): number {
  const withoutUrls = post.normalize("NFC").replace(URL_RE, "");
  const urls = (post.match(URL_RE) ?? []).length * URL_WEIGHT;
  let total = 0;
  for (const ch of withoutUrls) {
    const cp = ch.codePointAt(0) ?? 0;
    total += LIGHT_RANGES.some(({ lo, hi }) => cp >= lo && cp <= hi) ? LIGHT_WEIGHT : HEAVY_WEIGHT;
  }
  return total + urls;
}

/** Render a template into its output text. */
export function renderPost(template: string, facts: Readonly<Record<string, Fact>>, where: string): RenderedPost {
  const header = HEADER_RE.exec(template)?.[1] ?? "";
  const body = template.replace(HEADER_RE, "");
  const manual = BLOCKER_RE.exec(header)?.[1]?.trim() ?? null;
  const pending = pendingKeys(body, facts);
  const reasons = [...(manual === null ? [] : [manual]), ...(pending.length === 0 ? [] : [`pending metrics: ${pending.join(", ")}`])];
  const filled = fillTemplate(body, facts, where).trim();
  const status = reasons.length === 0 ? "STATUS: READY" : `STATUS: BLOCKED (${reasons.join("; ")})`;
  return { text: `${status}\n\n${filled}\n`, posts: filled.split(POST_SEPARATOR.trim()).map((p) => p.trim()).filter((p) => p !== ""), blocked: reasons.length > 0, reason: reasons.length === 0 ? null : reasons.join("; ") };
}
