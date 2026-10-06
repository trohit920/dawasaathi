/**
 * @file N1 sweep on the real catalogue: for every unread (unparsed) medicine row, a strip
 * naming that row's own molecules must never be told "not in the Jan Aushadhi list".
 * Molecules are taken from the row text the same way strips are read: the name before
 * the first strength or form word, split at "and", "+", "/" (alternative names) and
 * commas, then decomposed.
 */
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { matchComposition } from "../../lib/match/match";
import { decomposeName } from "../../lib/match/molecule";
import { loadCatalogue } from "../../lib/match/serialise";
import { canonicalText } from "../../lib/match/text";
import { type Composition, DosageForm, ReleaseType } from "../../lib/match/types";

const CATALOGUE = "public/data/catalogue.json";
const SPLIT = /\s*(?:\+|,|\/|\band\b|&)\s*/u;
const STOP = /\s(?:\d|\(|tablets?\b|capsules?\b|injection\b|syrup\b|suspension\b|cream\b|gel\b|ointment\b|drops?\b|solution\b|mouth\b|gargle\b|ip\b|bp\b|usp\b)/u;

/** Molecule names a reader would take from an unread row. */
function rowMolecules(name: string): string[] {
  return name.split(SPLIT).map((part) => canonicalText(part)).map((part) => part.split(STOP)[0] ?? "").map((part) => decomposeName(part).molecule).filter((m) => m.length > 0 && /\p{L}/u.test(m));
}

/** A query with those molecules at an arbitrary strength. */
function query(molecules: readonly string[]): Composition {
  return { components: molecules.map((molecule) => ({ molecule, saltForm: null, strength: { total: { dim: "mass", amount: { num: 1n, den: 1n } }, perMl: null }, release: ReleaseType.IR, basis: "as_labelled" })), dosageForm: DosageForm.Tablet, filmCoated: false, release: ReleaseType.IR };
}

test("no unread row's own molecules are ever 'not in the list'", () => {
  const raw = JSON.parse(readFileSync(CATALOGUE, "utf8")) as { unparsed_medicines: string[] };
  const index = loadCatalogue(raw).index;
  const offenders = raw.unparsed_medicines.flatMap((name) => {
    const molecules = [...new Set(rowMolecules(name))];
    return molecules.length > 0 && matchComposition(query(molecules), index).status === "NOT_IN_CATALOGUE" ? [`${name} -> ${molecules.join(" + ")}`] : [];
  });
  expect(raw.unparsed_medicines.length).toBeGreaterThan(400);
  expect(offenders).toEqual([]);
});
