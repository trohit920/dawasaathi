/**
 * @file Ported verbatim from .dev/tester-probes/round2/harness.probe.test.ts.
 * Round-2 tester audit of the evals:matcher mutation harness (read-only, in-process).
 * Checks that every mutant strip really denotes its expected composition (not vacuous),
 * that no mutant equals its source, and reports status counts per mutation kind.
 */
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { canonicalComposition, MUTATION_KINDS, mutatedCase, toStrip } from "../../lib/match/eval-mutations";
import { matchExtraction } from "../../lib/match/match";
import { isInvalidInput, normaliseExtraction } from "../../lib/match/normalise-extraction";
import { loadCatalogue } from "../../lib/match/serialise";
import type { ParsedProduct } from "../../lib/match/types";

const CATALOGUE = loadCatalogue(JSON.parse(readFileSync("public/data/catalogue.json", "utf8")) as unknown);
const PRODUCTS: ParsedProduct[] = [...CATALOGUE.index.byKey.values()].flat();

interface Tally { applicable: number; misencoded: number; identicalToSource: number; statuses: Record<string, number>; falseMatches: number }

test("every mutant strip denotes its expected composition and differs from its source", () => {
  const tallies: Record<string, Tally> = {};
  const misencodedExamples: string[] = [];
  let positives = 0;
  let positiveMisencoded = 0;
  for (const p of PRODUCTS) {
    const strip = toStrip(p.composition);
    if (strip === null) continue;
    positives += 1;
    const norm = normaliseExtraction(strip);
    if (isInvalidInput(norm) || canonicalComposition(norm) !== canonicalComposition(p.composition)) positiveMisencoded += 1;
    for (const kind of MUTATION_KINDS) {
      const t = (tallies[kind] ??= { applicable: 0, misencoded: 0, identicalToSource: 0, statuses: {}, falseMatches: 0 });
      const c = mutatedCase(p.composition, kind);
      if (c === null) continue;
      t.applicable += 1;
      const want = canonicalComposition(c.expected);
      if (want === canonicalComposition(p.composition)) t.identicalToSource += 1;
      const n = normaliseExtraction(c.strip);
      if (isInvalidInput(n) || canonicalComposition(n) !== want) {
        t.misencoded += 1;
        if (misencodedExamples.length < 12) misencodedExamples.push(`${kind}:${String(p.row.drugCode)} ${isInvalidInput(n) ? n.reason : "differs"}`);
      }
      const r = matchExtraction(c.strip, CATALOGUE.index);
      t.statuses[r.status] = (t.statuses[r.status] ?? 0) + 1;
      if (r.status === "MATCH") t.falseMatches += r.products.filter((x) => canonicalComposition(x.composition) !== want).length;
    }
  }
  const summary = JSON.stringify({ positives, positiveMisencoded, tallies, misencodedExamples });
  process.stdout.write(`HARNESS ${summary}\n`);
  expect(positiveMisencoded, summary).toBe(0);
  for (const kind of MUTATION_KINDS) {
    expect(tallies[kind]?.identicalToSource, `${kind} ${summary}`).toBe(0);
    expect(tallies[kind]?.misencoded, `${kind} ${summary}`).toBe(0);
    expect(tallies[kind]?.falseMatches, kind).toBe(0);
  }
});
