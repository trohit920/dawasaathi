/**
 * @file Matcher-level structured evaluation through the real CLI (I/O adapter).
 * Positives: every expressible parsed product as a strip, plus equivalence-preserving
 * rewrites (g/mcg, per 5 ml). Negatives: every round-trip-valid single-attribute
 * mutation of every component. A false match is any returned product whose independent
 * canonical composition differs from the query's. Writes evals/results.json
 * (structured inputs, not photos).
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { arch, platform } from "node:os";
import { canonicalComposition, type Case, MUTATION_KINDS, mutatedCases, type MutationContext, POSITIVE_KINDS, positiveCases, toStrip } from "../lib/match/eval-mutations";
import { loadCatalogue } from "../lib/match/serialise";
import type { Composition, ParsedProduct } from "../lib/match/types";
import { createLogger } from "../lib/observe/logger";

const MAX_EXAMPLES = 10;

const JSON_INDENT = 2;

const CATALOGUE = "public/data/catalogue.json";
const RESULTS = "evals/results.json";
const RULE_OF_THREE = 3;
const SEED = 42;
const logger = createLogger({ component: "matcher-eval" });

/** A case with its kind, polarity and source product. */
interface Labelled extends Case { readonly id: string; readonly kind: string; readonly positive: boolean; readonly sourceCode: number }

/** Per-kind tallies. */
interface KindTally { n: number; falseMatches: number; selfMatched: number; outcomes: Record<string, number> }

/** Build all positive and negative cases from the catalogue. */
function buildCases(products: readonly ParsedProduct[]): Labelled[] {
  const ctx: MutationContext = { moleculePool: [...new Set(products.flatMap((p) => p.composition.components.map((c) => c.molecule)))].sort(), seed: SEED };
  const cases: Labelled[] = [];
  for (const p of products) {
    const code = p.row.drugCode;
    const strip = toStrip(p.composition);
    if (strip === null) {
      continue;
    }
    cases.push({ id: `pos:base:${String(code)}`, kind: "positive", positive: true, sourceCode: code, strip, expected: p.composition });
    for (const kind of POSITIVE_KINDS) {
      positiveCases(p.composition, kind).forEach((c, i) => cases.push({ ...c, id: `pos:${kind}:${String(code)}:${String(i)}`, kind, positive: true, sourceCode: code }));
    }
    for (const kind of MUTATION_KINDS) {
      mutatedCases(p.composition, kind, undefined, ctx, code).forEach((c, i) => cases.push({ ...c, id: `neg:${kind}:${String(code)}:${String(i)}`, kind, positive: false, sourceCode: code }));
    }
  }
  return cases;
}

/** Run all cases through the CLI and return its output lines by id. */
function runCli(cases: readonly Labelled[]): Promise<Map<string, { status: string; drugCodes?: number[] }>> {
  return new Promise((resolve, reject) => {
    const child = spawn("npx", ["tsx", "scripts/matcher-cli.ts", CATALOGUE], { stdio: ["pipe", "pipe", "inherit"] });
    const chunks: Buffer[] = [];
    child.stdout.on("data", (chunk: Buffer) => { chunks.push(chunk); });
    child.on("error", reject);
    child.on("close", () => {
      const map = new Map<string, { status: string; drugCodes?: number[] }>();
      for (const line of Buffer.concat(chunks).toString("utf8").split("\n").filter((l) => l !== "")) {
        const parsed = JSON.parse(line) as { id: string; status: string; drugCodes?: number[] };
        map.set(parsed.id, parsed);
      }
      resolve(map);
    });
    child.stdin.end(cases.map((c) => JSON.stringify({ id: c.id, extraction: c.strip })).join("\n") + "\n");
  });
}

/** Tally outcomes per kind. */
function tally(cases: readonly Labelled[], outputs: Map<string, { status: string; drugCodes?: number[] }>, byCode: Map<number, Composition>): { kinds: Record<string, KindTally>; examples: string[] } {
  const kinds: Record<string, KindTally> = {};
  const examples: string[] = [];
  for (const c of cases) {
    const t = (kinds[c.kind] ??= { n: 0, falseMatches: 0, selfMatched: 0, outcomes: {} });
    const out = outputs.get(c.id);
    const status = out?.status ?? "NO_OUTPUT";
    t.n += 1;
    t.outcomes[status] = (t.outcomes[status] ?? 0) + 1;
    const returned = status === "MATCH" ? (out?.drugCodes ?? []) : [];
    const want = canonicalComposition(c.expected);
    const wrong = returned.filter((code) => { const comp = byCode.get(code); return comp === undefined || canonicalComposition(comp) !== want; });
    t.falseMatches += wrong.length;
    if (wrong.length > 0 && examples.length < MAX_EXAMPLES) examples.push(`${c.id} -> ${wrong.join(",")}`);
    if (c.positive && returned.includes(c.sourceCode)) t.selfMatched += 1;
  }
  return { kinds, examples };
}

/** Sum a field over kinds of one polarity. */
function sum(kinds: Record<string, KindTally>, names: readonly string[], field: "n" | "falseMatches" | "selfMatched"): number {
  return names.reduce((a, k) => a + (kinds[k]?.[field] ?? 0), 0);
}

/** Write results.json with measured metrics and one labelled structural invariant. */
async function main(): Promise<void> {
  const catalogue = loadCatalogue(JSON.parse(readFileSync(CATALOGUE, "utf8")) as unknown);
  const products = [...catalogue.index.byKey.values()].flat();
  const byCode = new Map(products.map((p) => [p.row.drugCode, p.composition]));
  const cases = buildCases(products);
  const { kinds, examples } = tally(cases, await runCli(cases), byCode);
  const posNames = ["positive", ...POSITIVE_KINDS];
  const negatives = sum(kinds, MUTATION_KINDS, "n");
  const falseNeg = sum(kinds, MUTATION_KINDS, "falseMatches");
  const common = { ci95: null, dataset: `catalogue snapshot ${catalogue.snapshot}, structured inputs (not photos)`, measured_at_utc: new Date().toISOString().replace(/\.\d{3}Z$/u, "Z"), machine: `local development machine (${platform()} ${arch()}, Node ${process.version})` };
  const metrics = {
    matcher_strip_self_match_rate: { ...common, status: "measured", value: sum(kinds, posNames, "selfMatched") / sum(kinds, posNames, "n"), n: sum(kinds, posNames, "n"), by_kind: Object.fromEntries(posNames.map((k) => [k, kinds[k] ?? null])), method: "each expressible parsed product as a strip, plus g/mcg and per-5-ml rewrites, through scripts/matcher-cli.ts; counts cases that return their source product" },
    matcher_false_matches_positive: { ...common, status: "measured", value: sum(kinds, posNames, "falseMatches"), n: sum(kinds, posNames, "n"), method: "returned products whose independent canonical composition differs from the query (positives)" },
    matcher_false_matches_negative: { ...common, status: "measured", value: falseNeg, n: negatives, by_mutation: Object.fromEntries(MUTATION_KINDS.map((k) => [k, kinds[k] ?? { n: 0, falseMatches: 0, selfMatched: 0, outcomes: {} }])), false_match_rate_upper95_rule_of_three: falseNeg === 0 && negatives > 0 ? RULE_OF_THREE / negatives : null, method: "every round-trip-valid single-attribute mutation of every component (all vocabulary salt forms, all release classes, all dosage forms, film coat, drop or add a seeded catalogue molecule, swap strengths, basis, unit dimension, total vs per-ml slot, look-alike molecules) through the CLI; a false match is a returned product whose independent canonical composition differs from the mutated query" },
    matcher_returned_rows_identical: { ...common, status: "structural_invariant", value: null, n: null, method: "matchComposition returns only candidates for which compareComposition is equal; this holds by construction and is not a measurement" },
  };
  const previous = existsSync(RESULTS) ? (JSON.parse(readFileSync(RESULTS, "utf8")) as { metrics?: Record<string, unknown> }) : {};
  const merged = Object.fromEntries(Object.entries({ ...(previous.metrics ?? {}), ...metrics }).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(RESULTS, `${JSON.stringify({ generated_by: "npm run evals (scripts/matcher-eval.ts + python -m dawasaathi_evals)", metrics: merged }, null, JSON_INDENT)}\n`);
  logger.info({ cases: cases.length, negatives, falseNeg, examples, perKind: Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, `${String(v.n)}/${String(v.falseMatches)}`])) }, "matcher eval written");
}

await main();
