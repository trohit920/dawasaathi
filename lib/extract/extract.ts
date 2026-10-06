/**
 * @file Extraction orchestration: one call, one retry on schema failure, then abstain.
 * Plausibility hints never change the extraction; they only ask the user to check a
 * number on the confirm screen. A refusal abstains immediately.
 */
import { parsers } from "../match/normalise-extraction";
import { strengthLabel } from "./known-strengths";
import type { ImageInput, ExtractionModel } from "./anthropic-client";
import type { TokenUsage } from "./cost";
import { MAX_ATTEMPTS } from "./cost";
import { constraintProblems, type ModelExtraction } from "./schema";

/** A non-blocking "please check this against the strip" hint. */
export interface PlausibilityHint {
  readonly code: "STRENGTH_NOT_IN_CATALOGUE" | "FIELD_UNREADABLE" | "MRP_UNUSUAL";
  readonly componentIndex: number | null;
  readonly field: string;
}

/** Optional catalogue knowledge for hints: strengths ("<decimal> mg") per canonical molecule (after synonyms). */
export type KnownStrengths = (molecule: string) => ReadonlySet<string> | null;

/** Result of extract(). */
export type ExtractionOutcome =
  | { readonly status: "ok"; readonly extraction: ModelExtraction; readonly hints: readonly PlausibilityHint[]; readonly usage: readonly TokenUsage[] }
  | { readonly status: "unreadable"; readonly reason: "SCHEMA_INVALID" | "MAX_TOKENS" | "REFUSED"; readonly usage: readonly TokenUsage[] };

/** MRP above this (INR) is unusual enough to ask the user to re-check. */
export const UNUSUAL_MRP_INR = 20_000;

/** Canonical molecule (same normaliser as matching), so synonyms find their catalogue entry. */
function canonicalMolecule(component: ModelExtraction["components"][number]): string {
  const name = parsers.name(component);
  return parsers.isInvalid(name) ? component.molecule.trim().toLowerCase() : name.molecule;
}

/** Compute plausibility hints for an extraction. */
export function plausibilityHints(extraction: ModelExtraction, known?: KnownStrengths): PlausibilityHint[] {
  const hints: PlausibilityHint[] = extraction.unreadable_fields.map((field) => ({ code: "FIELD_UNREADABLE", componentIndex: null, field }));
  extraction.components.forEach((component, index) => {
    const strengths = known?.(canonicalMolecule(component)) ?? null;
    if (strengths !== null && strengths.size > 0 && !strengths.has(strengthLabel(component.strength_value, component.strength_unit))) {
      hints.push({ code: "STRENGTH_NOT_IN_CATALOGUE", componentIndex: index, field: "strength_value" });
    }
  });
  const mrp = extraction.printed_mrp_inr === null ? null : Number(extraction.printed_mrp_inr);
  if (mrp !== null && mrp > UNUSUAL_MRP_INR) {
    hints.push({ code: "MRP_UNUSUAL", componentIndex: null, field: "printed_mrp_inr" });
  }
  return hints;
}

/** Read a strip: up to MAX_ATTEMPTS calls; schema failures retry, refusals abstain. */
export async function extract(model: ExtractionModel, image: ImageInput, known?: KnownStrengths): Promise<ExtractionOutcome> {
  const usage: TokenUsage[] = [];
  let lastFailure: "SCHEMA_INVALID" | "MAX_TOKENS" = "SCHEMA_INVALID";
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const reply = await model.read(image);
    usage.push(reply.usage);
    if (reply.kind === "refusal") {
      return { status: "unreadable", reason: "REFUSED", usage };
    }
    if (reply.kind === "ok" && constraintProblems(reply.extraction).length === 0) {
      return { status: "ok", extraction: reply.extraction, hints: plausibilityHints(reply.extraction, known), usage };
    }
    lastFailure = reply.kind === "max_tokens" ? "MAX_TOKENS" : "SCHEMA_INVALID";
  }
  return { status: "unreadable", reason: lastFailure, usage };
}
