/**
 * @file Exact equality of components and compositions, reporting the first difference.
 * Order of checks: component set, dosage form, then per component salt form, strength
 * basis, strength slots and dimensions, strength values, release. There is no notion
 * of "close": a comparison is either equal or carries one reason.
 */
import { eq, toFractionString } from "./rational";
import { type Component, type Composition, NoMatchReason, type Strength, type StrengthSet } from "./types";
import { VOCAB, type Vocabulary } from "./vocab";

/** Outcome of comparing a query with one candidate. */
export type Comparison =
  | { readonly equal: true }
  | { readonly equal: false; readonly reason: NoMatchReason; readonly depth: number };

const DEPTH_COMPONENTS = 0;
const DEPTH_DOSAGE = 1;
const DEPTH_COMPONENT_BASE = 2;
const CHECKS_PER_COMPONENT = 5;

/** Build a non-equal comparison. */
function differs(reason: NoMatchReason, depth: number): Comparison {
  return { equal: false, reason, depth };
}

/** Stable text key of one strength slot. */
function strengthKey(strength: Strength | null): string {
  return strength === null ? "-" : `${strength.dim}:${toFractionString(strength.amount)}`;
}

/** Deterministic sort key for pairing components (molecule first, then the rest). */
export function componentKey(component: Component): string {
  const { total, perMl } = component.strength;
  return [component.molecule, component.saltForm ?? "", strengthKey(total), strengthKey(perMl), component.release, component.basis].join("|");
}

/** Compare one strength slot (total or per-ml). */
function compareSlot(a: Strength | null, b: Strength | null): NoMatchReason | null {
  if (a === null || b === null) {
    return a === b ? null : NoMatchReason.StrengthBasisDiffers;
  }
  if (a.dim !== b.dim) {
    return NoMatchReason.DimensionMismatch;
  }
  return eq(a.amount, b.amount) ? null : NoMatchReason.StrengthDiffers;
}

/** Compare both strength slots; basis and dimension problems win over value differences. */
function compareStrengths(a: StrengthSet, b: StrengthSet): NoMatchReason | null {
  const slots = [compareSlot(a.total, b.total), compareSlot(a.perMl, b.perMl)];
  const basis = slots.find((r) => r === NoMatchReason.StrengthBasisDiffers);
  const dimension = slots.find((r) => r === NoMatchReason.DimensionMismatch);
  return basis ?? dimension ?? slots.find((r) => r !== null) ?? null;
}

/** Compare salt forms; an unspecified side differs unless the molecule is allowlisted. */
function compareSaltForm(query: Component, candidate: Component, vocab: Vocabulary): NoMatchReason | null {
  if (query.saltForm === candidate.saltForm) {
    return null;
  }
  if (query.saltForm === null || candidate.saltForm === null) {
    return vocab.saltFormAllowlist.has(query.molecule) ? null : NoMatchReason.SaltFormUnspecified;
  }
  return NoMatchReason.SaltFormDiffers;
}

/**
 * Strength bases are equal only when identical, or when an explicit reviewed rule says
 * a strip "eq. to base" strength equals the catalogue's unqualified strength for this
 * molecule and salt form (vocab/basis-equivalence.json). Elemental never equals anything else.
 */
export function basisEqual(query: Component, candidate: Component, vocab: Vocabulary = VOCAB): boolean {
  if (query.basis === candidate.basis) {
    return true;
  }
  const pair = new Set([query.basis, candidate.basis]);
  const saltForm = candidate.saltForm ?? query.saltForm ?? "";
  return pair.has("base_eq") && pair.has("as_labelled") && vocab.baseEqualsLabelled.has(`${query.molecule}|${saltForm}`);
}

/** Plain code-unit ordering (no locale collation). */
export function codeUnitCompare(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}

/** Compare two components; null when identical. */
export function compareComponent(query: Component, candidate: Component, vocab: Vocabulary = VOCAB): { reason: NoMatchReason; step: number } | null {
  const checks: (() => NoMatchReason | null)[] = [
    () => (query.molecule === candidate.molecule ? null : NoMatchReason.ComponentSetDiffers),
    () => compareSaltForm(query, candidate, vocab),
    () => (basisEqual(query, candidate, vocab) ? null : NoMatchReason.StrengthBasisDiffers),
    () => compareStrengths(query.strength, candidate.strength),
    () => (query.release === candidate.release ? null : NoMatchReason.ReleaseDiffers),
  ];
  for (const [step, check] of checks.entries()) {
    const reason = check();
    if (reason !== null) {
      return { reason, step };
    }
  }
  return null;
}

/** Sorted molecule list, the catalogue index key. */
export function moleculeKey(components: readonly Component[]): string {
  return components.map((c) => c.molecule).sort(codeUnitCompare).join(" \u0000 ");
}

/** Compare a query composition with a candidate; equal only if every attribute is identical. */
export function compareComposition(query: Composition, candidate: Composition, vocab: Vocabulary = VOCAB): Comparison {
  if (moleculeKey(query.components) !== moleculeKey(candidate.components)) {
    return differs(NoMatchReason.ComponentSetDiffers, DEPTH_COMPONENTS);
  }
  if (query.dosageForm !== candidate.dosageForm || query.filmCoated !== candidate.filmCoated) {
    return differs(NoMatchReason.DosageFormDiffers, DEPTH_DOSAGE);
  }
  if (query.components.length !== candidate.components.length) {
    return differs(NoMatchReason.ComponentSetDiffers, DEPTH_COMPONENTS);
  }
  const sortedQuery = [...query.components].sort((a, b) => codeUnitCompare(componentKey(a), componentKey(b)));
  const sortedCandidate = [...candidate.components].sort((a, b) => codeUnitCompare(componentKey(a), componentKey(b)));
  for (const [index, component] of sortedQuery.entries()) {
    const other = sortedCandidate[index];
    const difference = other === undefined ? { reason: NoMatchReason.ComponentSetDiffers, step: 0 } : compareComponent(component, other, vocab);
    if (difference !== null) {
      return differs(difference.reason, DEPTH_COMPONENT_BASE + index * CHECKS_PER_COMPONENT + difference.step);
    }
  }
  return { equal: true };
}
