/**
 * @file Text normalisation shared by catalogue parsing and strip normalisation.
 * N1 NFKC and whitespace collapse, N3 typo table, stereo-prefix canonicalisation,
 * N2 case-fold, N4 synonym phrases, N5 pharmacopoeia tokens dropped. Pure functions.
 */
import { VOCAB, type Vocabulary } from "./vocab";

const WHITESPACE_RUN = /\s+/gu;
const PHARMACOPOEIA = /(?<![\p{L}\p{N}])(?:ip|bp|usp|i\.p\.?|b\.p\.?|u\.s\.p\.?|ph\.\s?eur\.?)(?![\p{L}\p{N}])/giu;
const TOKEN_SPLIT = /(\s+|[,()+&/])/u;
/** "L- Carnitine", "D -Ribose", "DL- Methionine": close the gap after an L/D/DL prefix. */
const LD_PREFIX_GAP = /(?<![\p{L}\p{N}])(dl|l|d)\s*-\s+(?=\p{L})/giu;

/** N1: NFKC, NBSP and every whitespace run to one ASCII space, trimmed. */
export function normaliseSpace(text: string): string {
  return text.normalize("NFKC").replace(WHITESPACE_RUN, " ").trim();
}

/** N2: case-fold for keys. */
export function foldKey(text: string): string {
  return text.toLowerCase();
}

/** Escape a literal for use inside a RegExp. */
function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

/** N3: replace whole tokens found in the typo table (case-insensitive, exact token). */
export function applyTypos(text: string, vocab: Vocabulary = VOCAB): string {
  return text
    .split(TOKEN_SPLIT)
    .map((part) => vocab.typos.get(part.toLowerCase()) ?? part)
    .join("");
}

/** Canonicalise S-enantiomer prefix spellings ("S(-)", "S (-)", "S-", "S- ") to "s-". */
export function canonicaliseStereo(text: string, vocab: Vocabulary = VOCAB): string {
  let result = text;
  for (const prefix of vocab.stereoPrefixes) {
    const flags = prefix.includes("(") ? "giu" : "gu";
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(prefix.trimEnd())}\\s*(?=\\p{L})`, flags);
    result = result.replace(pattern, "s-");
  }
  return result;
}

/** N4: replace synonym phrases (lower-case input, whole-word, longest first). */
export function applySynonyms(lowerText: string, vocab: Vocabulary = VOCAB): string {
  let result = lowerText;
  for (const { from, to } of vocab.synonyms) {
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}-])${escapeRegex(from)}(?![\\p{L}\\p{N}])`, "gu");
    result = result.replace(pattern, to);
  }
  return result;
}

/** N5: drop pharmacopoeia tokens (IP, BP, USP, Ph. Eur.) and re-collapse spaces. */
export function dropPharmacopoeia(text: string): string {
  return normaliseSpace(text.replace(PHARMACOPOEIA, " "));
}

/** Close the space in L-/D-/DL- stereo prefixes ("l- carnitine" becomes "l-carnitine"). */
export function closeLdPrefix(text: string): string {
  return text.replace(LD_PREFIX_GAP, "$1-");
}

/** Full normalisation pipeline to a lower-case canonical string. */
export function canonicalText(text: string, vocab: Vocabulary = VOCAB): string {
  const spaced = normaliseSpace(text);
  const stereo = canonicaliseStereo(closeLdPrefix(applyTypos(spaced, vocab)), vocab);
  return normaliseSpace(applySynonyms(foldKey(dropPharmacopoeia(stereo)), vocab));
}
