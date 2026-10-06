/**
 * @file Supported locales, their native names, BCP-47 tags and script families.
 * The script decides which Noto font family renders the page.
 */

/** Supported locale codes (URL segment). */
export const LOCALES = ["en", "hi", "ta", "bn", "te", "mr", "kn", "ml", "gu"] as const;

/** A supported locale code. */
export type Locale = (typeof LOCALES)[number];

/** Display and speech metadata for one locale. */
export interface LocaleInfo {
  readonly code: Locale;
  readonly nativeName: string;
  readonly englishName: string;
  /** BCP-47 tag for the html lang attribute and speech synthesis. */
  readonly tag: string;
  readonly script: "latin" | "deva" | "taml" | "beng" | "telu" | "knda" | "mlym" | "gujr";
}

/** Locale metadata in display order. */
export const LOCALE_INFO: readonly LocaleInfo[] = [
  { code: "en", nativeName: "English", englishName: "English", tag: "en-IN", script: "latin" },
  { code: "hi", nativeName: "हिन्दी", englishName: "Hindi", tag: "hi-IN", script: "deva" },
  { code: "bn", nativeName: "বাংলা", englishName: "Bengali", tag: "bn-IN", script: "beng" },
  { code: "te", nativeName: "తెలుగు", englishName: "Telugu", tag: "te-IN", script: "telu" },
  { code: "mr", nativeName: "मराठी", englishName: "Marathi", tag: "mr-IN", script: "deva" },
  { code: "ta", nativeName: "தமிழ்", englishName: "Tamil", tag: "ta-IN", script: "taml" },
  { code: "gu", nativeName: "ગુજરાતી", englishName: "Gujarati", tag: "gu-IN", script: "gujr" },
  { code: "kn", nativeName: "ಕನ್ನಡ", englishName: "Kannada", tag: "kn-IN", script: "knda" },
  { code: "ml", nativeName: "മലയാളം", englishName: "Malayalam", tag: "ml-IN", script: "mlym" },
];

/** Type guard for locale codes. */
export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

/** Metadata for a locale (English when unknown). */
export function localeInfo(locale: string): LocaleInfo {
  return LOCALE_INFO.find((info) => info.code === locale) ?? LOCALE_INFO[0] ?? { code: "en", nativeName: "English", englishName: "English", tag: "en-IN", script: "latin" };
}
