/**
 * @file Message catalogues and typed translation helpers.
 * Server code loads a locale's messages and passes them to client components, so
 * only the needed catalogue reaches the browser. Placeholders are a name in braces.
 */
import bn from "./locales/bn.json";
import en from "./locales/en.json";
import gu from "./locales/gu.json";
import hi from "./locales/hi.json";
import kn from "./locales/kn.json";
import ml from "./locales/ml.json";
import mr from "./locales/mr.json";
import ta from "./locales/ta.json";
import te from "./locales/te.json";
import type { Locale } from "./config";

/** Every message key (taken from the English source catalogue). */
export type MessageKey = keyof typeof en.messages;

/** A complete message catalogue for one locale. */
export type Messages = Readonly<Record<MessageKey, string>>;

const CATALOGUES: Readonly<Record<Locale, { reviewStatus: string; messages: Messages }>> = { en, hi, ta, bn, te, mr, kn, ml, gu };

/** Messages for a locale. */
export function getMessages(locale: Locale): Messages {
  return CATALOGUES[locale].messages;
}

/** Review status of a locale's translation ("SOURCE" for English). */
export function reviewStatus(locale: Locale): string {
  return CATALOGUES[locale].reviewStatus;
}

/** Replace brace-delimited name placeholders with values. */
export function format(template: string, vars: Readonly<Record<string, string | number>> = {}): string {
  return template.replace(/\{(\w+)\}/gu, (whole, name: string) => {
    const value = vars[name];
    return value === undefined ? whole : String(value);
  });
}

/** Translator bound to a catalogue. */
export type Translate = (key: MessageKey, vars?: Readonly<Record<string, string | number>>) => string;

/** Build a translator for a catalogue. */
export function translator(messages: Messages): Translate {
  return (key, vars) => format(messages[key], vars);
}
