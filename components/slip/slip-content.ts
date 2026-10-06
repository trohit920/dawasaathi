/**
 * @file Turn slip entries and words into the three outputs besides the screen: the
 * spoken parts (request in the page language, medicine names in English), and the
 * lines of the saved image. Pure.
 */
import type { SpeechPart } from "./ReadAloud";
import type { ImageLine } from "./save-image";
import type { SlipEntry, SlipWords } from "./slip-model";

/** English tag used for medicine names (printed in English on the strip). */
export const ENGLISH_TAG = "en-IN";

/** Spoken parts: request, then each medicine in English, then the safety line. */
export function slipSpeech(entries: readonly SlipEntry[], words: SlipWords, tag: string): SpeechPart[] {
  const medicines = entries.map((e) => ({ text: [...e.generics, ...e.composition].join(". "), tag: ENGLISH_TAG }));
  return [{ text: words.ask, tag }, ...medicines, { text: words.safety, tag }];
}

/** Lines of the saved image, top to bottom. */
export function slipImageLines(entries: readonly SlipEntry[], words: SlipWords, askEnglish: string | null): ImageLine[] {
  const head: ImageLine[] = [...(words.demoMarker === null ? [] : [{ text: words.demoMarker, big: true }]), { text: words.ask, big: false }, ...(askEnglish === null ? [] : [{ text: askEnglish, big: false }])];
  const body = entries.flatMap((e) => [...e.generics.map((g) => ({ text: g, big: true })), { text: `${words.compositionLabel}: ${e.composition.join("; ")}`, big: false }]);
  return [...head, ...body, ...(words.dataLine === null ? [] : [{ text: words.dataLine, big: false }]), { text: words.safety, big: true }];
}
