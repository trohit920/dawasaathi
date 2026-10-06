/**
 * @file Local-only data test: the rows the tester found mis-parsed (C4) now either
 * abstain or parse to the hand-verified composition. Needs the snapshot.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { nameProblem } from "../../lib/match/name-guard";
import { parseCatalogueRow } from "../../lib/match/parse-catalogue";
import type { CatalogueRow } from "../../lib/match/types";

const ROOT = "data/snapshots";
const latest = readdirSync(ROOT).filter((n) => /^\d{8}T\d{6}Z$/u.test(n)).sort().at(-1) ?? "";
const ROWS = JSON.parse(readFileSync(join(ROOT, latest, "products.json"), "utf8")) as CatalogueRow[];
const byCode = (code: number): CatalogueRow | undefined => ROWS.find((r) => r.drugCode === code);

const MUST_ABSTAIN = [1668, 2765, 109, 2403, 2207, 2208, 643, 1248, 676, 2690, 171, 22, 710, 709, 410, 2456, 725, 1440, 1466, 1767];

test.each(MUST_ABSTAIN)("row %d abstains (NotParseable)", (code) => {
  const row = byCode(code);
  expect(row).toBeDefined();
  if (row !== undefined) {
    expect(parseCatalogueRow(row).kind).toBe("not_parseable");
  }
});

const MUST_PARSE: readonly [number, string, string, string][] = [
  [2037, "esomeprazole", "DR_GR", "tablet"],
  [2038, "pantoprazole", "DR_GR", "tablet"],
  [689, "clotrimazole", "IR", "vaginal_tablet"],
  [2518, "clotrimazole", "IR", "vaginal_gel"],
  [2556, "fluconazole", "IR", "dusting_powder"],
  [1630, "formoterol", "IR", "inhalation_powder"],
  [1717, "polymyxin b", "IR", "eye_ointment"],
  [1675, "l-ornithine l-aspartate", "IR", "infusion"],
  [1703, "l-ornithine l-aspartate", "IR", "tablet"],
  [2083, "calcium", "IR", "tablet"],
];

test.each(MUST_PARSE)("row %d parses with molecule %s, release %s, form %s", (code, molecule, release, form) => {
  const row = byCode(code);
  const parsed = row === undefined ? null : parseCatalogueRow(row);
  expect(parsed?.kind).toBe("parsed");
  if (parsed?.kind === "parsed") {
    const component = parsed.composition.components.find((c) => c.molecule === molecule);
    expect(component, parsed.composition.components.map((c) => c.molecule).join(", ")).toBeDefined();
    expect(component?.release).toBe(release);
    expect(parsed.composition.dosageForm).toBe(form);
  }
});

test("no parsed molecule in the real catalogue contains a non-molecule word", () => {
  const offenders: string[] = [];
  for (const row of ROWS) {
    const parsed = parseCatalogueRow(row);
    if (parsed.kind === "parsed") {
      for (const c of parsed.composition.components) {
        if (nameProblem(`${c.molecule} ${c.saltForm ?? ""}`) !== null) offenders.push(`${String(row.drugCode)}: ${c.molecule}`);
      }
    }
  }
  expect(offenders).toEqual([]);
});
