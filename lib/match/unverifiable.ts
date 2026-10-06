/**
 * @file CANNOT_VERIFY support (pure). Catalogue medicine rows that could not be parsed
 * are never matched, but their names are tokenised with the same canonical text
 * pipeline so the matcher can tell "not in the list" apart from "in the list but not
 * checkable". Matching is whole-token and exact: every strip molecule must appear as a
 * consecutive token run in one unparsed name, and that name must not also name another
 * molecule the catalogue knows (that row is a different combination, so it cannot be an
 * exact match). Salt and counter-ion words (sodium, succinate, from salt-forms.json and
 * the leading cations) never count as another molecule. A row whose text names a different dosage form (a vocabulary phrase, or a
 * liquid or topical word for a tablet or capsule strip) cannot be an exact match either.
 * Never fuzzy, never a product.
 */
import { findDosageForms } from "./lexicon";
import { LEADING_CATIONS } from "./molecule";
import { canonicalText } from "./text";
import type { DosageForm } from "./types";
import { VOCAB, type Vocabulary } from "./vocab";

const TOKEN_SEPARATOR = /[^\p{L}\p{N}-]+/u;

/** Canonical whole tokens of a name. */
export function mentionTokens(name: string, vocab: Vocabulary = VOCAB): readonly string[] {
  return canonicalText(name, vocab).split(TOKEN_SEPARATOR).filter((token) => token.length > 0);
}

/** True when `needle` occurs as a consecutive run inside `haystack`. */
function containsRun(haystack: readonly string[], needle: readonly string[]): boolean {
  if (needle.length === 0) return false;
  for (let i = 0; i + needle.length <= haystack.length; i += 1) {
    if (needle.every((token, j) => haystack[i + j] === token)) return true;
  }
  return false;
}

/** Token runs of a molecule name. */
function needleOf(molecule: string): string[] {
  return molecule.split(" ").filter((token) => token.length > 0);
}

/** An unparsed name with the known catalogue molecules it names. */
export interface UnparsedMention {
  readonly tokens: readonly string[];
  readonly knownMolecules: readonly string[];
  /** Dosage forms the name states with a vocabulary phrase. */
  readonly forms: readonly DosageForm[];
  /** True when the name has a liquid or topical word, so it is not a tablet or capsule. */
  readonly notSolid: boolean;
}

/** Whole words that mean a product is not a tablet or capsule. */
const NOT_SOLID_WORDS: ReadonlySet<string> = new Set(["suspension", "syrup", "drops", "drop", "injection", "infusion", "solution", "cream", "gel", "ointment", "lotion", "spray", "inhaler", "sachet", "powder", "elixir", "linctus"]);
const SOLID = /tablet|capsule/u;

/** True when a "molecule" is only salt or counter-ion words (sodium, succinate...): never "another molecule". */
export function isSaltWordMolecule(molecule: string, vocab: Vocabulary = VOCAB): boolean {
  const words = needleOf(molecule);
  return words.length > 0 && words.every((w) => vocab.saltForms.has(w) || LEADING_CATIONS.has(w));
}

/** Tokenise an unparsed name and record which known (non-salt) molecules and forms it names. */
export function unparsedMention(name: string, knownMolecules: readonly string[], vocab: Vocabulary = VOCAB): UnparsedMention {
  const tokens = mentionTokens(name, vocab);
  const forms = [...new Set(findDosageForms(canonicalText(name, vocab), vocab).map((f) => f.value.form))];
  const named = knownMolecules.filter((m) => !isSaltWordMolecule(m, vocab) && containsRun(tokens, needleOf(m)));
  return { tokens, knownMolecules: named, forms, notSolid: tokens.some((t) => NOT_SOLID_WORDS.has(t)) };
}

/** True when any unread name mentions any strip molecule (whole tokens): absence cannot be proved. */
export function unparsedMentionsAny(molecules: readonly string[], unparsed: readonly UnparsedMention[]): boolean {
  const needles = molecules.map(needleOf).filter((n) => n.length > 0);
  return unparsed.some((m) => needles.some((needle) => containsRun(m.tokens, needle)));
}

/** True when a row's stated form rules out the strip's form. */
function formRulesOut(mention: UnparsedMention, form: DosageForm | null): boolean {
  if (form === null) return false;
  if (mention.forms.length > 0 && !mention.forms.includes(form)) return true;
  return mention.notSolid && SOLID.test(form);
}

/** True when one unparsed name could be this exact product: every strip molecule, no other known molecule, no conflicting form. */
export function unparsedMentionsAll(molecules: readonly string[], unparsed: readonly (UnparsedMention | readonly string[])[], form: DosageForm | null = null): boolean {
  const needles = molecules.map(needleOf);
  const wanted = new Set(molecules);
  return needles.length > 0 && unparsed.some((entry) => {
    const mention: UnparsedMention = Array.isArray(entry) ? { tokens: entry as readonly string[], knownMolecules: [], forms: [], notSolid: false } : (entry as UnparsedMention);
    return needles.every((needle) => containsRun(mention.tokens, needle)) && mention.knownMolecules.every((m) => wanted.has(m)) && !formRulesOut(mention, form);
  });
}
