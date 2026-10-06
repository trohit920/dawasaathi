/**
 * @file Classifies top-level parentheticals in a catalogue name (forms F9-F12 and
 * parenthesised releases, dosage modifiers and strengths).
 * Each kept parenthetical is replaced by a placeholder token so later stages can tell
 * which component it belongs to; unknown parentheticals make the row NotParseable.
 */
import { exactRelease } from "./lexicon";
import { NotParseableReason, type ReleaseType } from "./types";
import { VOCAB, type Vocabulary } from "./vocab";

/** Opening and closing characters of a placeholder token. */
export const PH_OPEN = "⟦";
export const PH_CLOSE = "⟧";
/** Pattern matching one placeholder and capturing its index. */
export const PLACEHOLDER = /⟦(\d+)⟧/gu;

const DOSAGE_MODIFIERS: Readonly<Record<string, "dispersible" | "chewable">> = {
  dispersible: "dispersible",
  chewable: "chewable",
};
const ELEMENTAL = /^as elemental\s+(.+)$/u;
const HAS_DIGIT = /\d/u;

/** A parenthetical kept as a placeholder. */
export type Annotation =
  | { readonly kind: "release"; readonly release: ReleaseType }
  | { readonly kind: "strengths"; readonly text: string }
  | { readonly kind: "excipient" }
  | { readonly kind: "elemental"; readonly molecule: string }
  | { readonly kind: "clarifier"; readonly text: string };

/** A reason a name cannot be parsed, with a short detail. */
export interface ParseIssue {
  readonly reason: NotParseableReason;
  readonly detail: string;
}

/** Text with parentheticals replaced by placeholders. */
export interface Annotated {
  readonly text: string;
  readonly annotations: readonly Annotation[];
  readonly modifiers: readonly ("dispersible" | "chewable")[];
  readonly annotationForms: ReadonlySet<"F9" | "F10" | "F12">;
}

type Classified =
  | Annotation
  | { readonly kind: "drop"; readonly form: "F9" | "F12" }
  | { readonly kind: "modifier"; readonly modifier: "dispersible" | "chewable" }
  | ParseIssue;

/** Classify one parenthetical's lower-case content. */
export function classifyParen(content: string, vocab: Vocabulary = VOCAB): Classified {
  const text = content.trim();
  if (text.includes("(") || text.includes(")")) {
    return { reason: NotParseableReason.UnknownParen, detail: `nested: (${text})` };
  }
  if (vocab.ignorableAnnotations.has(text)) {
    return { kind: "drop", form: "F12" };
  }
  if (vocab.excipientMarkers.includes(text)) {
    return { kind: "excipient" };
  }
  if (vocab.excipientMarkers.some((marker) => text.endsWith(` ${marker}`))) {
    return { kind: "drop", form: "F9" };
  }
  const elemental = ELEMENTAL.exec(text);
  if (elemental !== null) {
    return { kind: "elemental", molecule: elemental[1] ?? "" };
  }
  const release = exactRelease(text, vocab);
  if (release !== null) {
    return { kind: "release", release };
  }
  const modifier = DOSAGE_MODIFIERS[text];
  if (modifier !== undefined) {
    return { kind: "modifier", modifier };
  }
  return HAS_DIGIT.test(text) ? { kind: "strengths", text } : { kind: "clarifier", text };
}

/** Split text into top-level parenthetical spans; null when brackets are unbalanced. */
export function topLevelParens(text: string): { start: number; end: number }[] | null {
  const spans: { start: number; end: number }[] = [];
  let depth = 0;
  let start = -1;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === "(") {
      depth += 1;
      if (depth === 1) {
        start = i;
      }
    } else if (char === ")") {
      depth -= 1;
      if (depth < 0) {
        return null;
      }
      if (depth === 0) {
        spans.push({ start, end: i + 1 });
      }
    }
  }
  return depth === 0 ? spans : null;
}

/** Type guard for ParseIssue values returned by the grammar stages. */
export function isIssue(value: unknown): value is ParseIssue {
  return typeof value === "object" && value !== null && "reason" in value && "detail" in value;
}

/** Replace every top-level parenthetical by a placeholder or drop it. */
export function annotate(text: string, vocab: Vocabulary = VOCAB): Annotated | ParseIssue {
  const spans = topLevelParens(text);
  if (spans === null) {
    return { reason: NotParseableReason.UnsupportedSyntax, detail: "unbalanced parentheses" };
  }
  const annotations: Annotation[] = [];
  const modifiers: ("dispersible" | "chewable")[] = [];
  const forms = new Set<"F9" | "F10" | "F12">();
  let result = "";
  let cursor = 0;
  for (const span of spans) {
    const classified = classifyParen(text.slice(span.start + 1, span.end - 1), vocab);
    if (isIssue(classified)) {
      return classified;
    }
    result += text.slice(cursor, span.start);
    cursor = span.end;
    if (classified.kind === "drop") {
      forms.add(classified.form);
    } else if (classified.kind === "modifier") {
      modifiers.push(classified.modifier);
    } else {
      if (classified.kind === "excipient" || classified.kind === "elemental") {
        forms.add("F9");
      } else if (classified.kind === "clarifier") {
        forms.add("F10");
      }
      result += ` ${PH_OPEN}${String(annotations.length)}${PH_CLOSE} `;
      annotations.push(classified);
    }
  }
  result += text.slice(cursor);
  return { text: result.replace(/\s+/gu, " ").trim(), annotations, modifiers, annotationForms: forms };
}
